import { PlusOutlined, EditOutlined, DeleteOutlined, FolderOutlined, FolderOpenOutlined, RightOutlined, DownOutlined } from '@ant-design/icons';
import type { ReactNode } from 'react';
import { Spin, Tooltip } from 'antd';
import PopupModal from '../PopupModal/PopupModal';
import InputFields from '../InputFields/InputFields';
import FileUploadSection from '../FileUploadSection/FileUploadSection';
import ToastMessages from '../ToastMessages';
import { useFolderStructureManagement } from './useFolderStructureHooks';
import { CloseCircleFilled } from '@ant-design/icons';
import { FOLDER_NAME_FIELD, MAX_FOLDER_DEPTH, canHaveChildren, getNodeAt, type FolderNode, type FolderRecord, type SubFolderRecord } from './Constant';
import { toTitleCase } from '../../utils/textUtils';
import { BulkDeleteBar, SelectCheckbox, useBulkDelete } from '../BulkDelete';

// "Folders" tab: pick a folder on the left; on the right manage its sub folders, each expandable to show its nested sub
// folders, which open in turn (up to MAX_FOLDER_DEPTH levels)
const FolderStructure = () => {
    const {
        folders,
        foldersLoading,
        selectedFolder,
        setSelectedFolderId,
        subFolders,
        subFoldersLoading,
        expandedKeys,
        toggleExpanded,
        isModalVisible,
        isDeleteModalVisible,
        isEdit,
        modalTitle,
        deleteMessage,
        name,
        nameError,
        isSaving,
        existingImageUrl,
        imageFileList,
        setImageFileList,
        removingImage,
        setRemovingImage,
        openAddModal,
        openAddNestedModal,
        openEditModal,
        openEditNestedModal,
        openDeleteNestedModal,
        closeModal,
        handleNameChange,
        handleSubmit,
        openDeleteModal,
        closeDeleteModal,
        handleDeleteConfirm,
        reloadFolders,
        reloadSubFolders,
        toastMessages,
        showSuccess,
        showError,
        hideToast,
    } = useFolderStructureManagement();

    // Folders and the selected folder's sub folders are selected (and bulk deleted) separately
    const folderBulk = useBulkDelete({
        resource: 'Folder',
        visibleIds: folders.map((folder) => folder.id),
        onDeleted: () => reloadFolders(),
        showSuccess,
        showError,
        noun: ['folder', 'folders'],
    });
    const subFolderBulk = useBulkDelete({
        resource: 'SubFolder',
        visibleIds: subFolders.map((subFolder) => subFolder.id),
        onDeleted: () => reloadSubFolders(),
        showSuccess,
        showError,
        noun: ['sub folder', 'sub folders'],
    });

    // "Select all" box for a panel head
    const renderSelectAll = (bulk: typeof folderBulk, ids: string[], label: string) => (
        <SelectCheckbox
            checked={ids.length > 0 && bulk.count === ids.length}
            indeterminate={bulk.count > 0}
            onChange={(checked) => bulk.setSelection(checked ? ids : [])}
            disabled={ids.length === 0}
            label={label}
        />
    );

    // Small edit / delete icons shown on every row
    const renderRowActions = (label: string, onEdit: () => void, onDelete: () => void) => (
        <span className="folder-structure__item-actions">
            <Tooltip title="Edit">
                <button
                    type="button"
                    className="school-book__chip-btn"
                    onClick={(event) => {
                        event.stopPropagation();
                        onEdit();
                    }}
                    aria-label={`Edit ${label}`}
                >
                    <EditOutlined />
                </button>
            </Tooltip>
            <Tooltip title="Delete">
                <button
                    type="button"
                    className="school-book__chip-btn"
                    onClick={(event) => {
                        event.stopPropagation();
                        onDelete();
                    }}
                    aria-label={`Delete ${label}`}
                >
                    <DeleteOutlined />
                </button>
            </Tooltip>
        </span>
    );

    // The row's picture when it has an image (imageUrl), otherwise the folder icon
    const renderRowIcon = (imageUrl: string | null | undefined, name: string, isOpen: boolean) =>
        imageUrl ? (
            <img className="folder-structure__thumb" src={imageUrl} alt={name} />
        ) : isOpen ? <FolderOpenOutlined /> : <FolderOutlined />;

    const renderFolder = (folder: FolderRecord) => {
        const isActive = folder.id === selectedFolder?.id;
        return (
            <div
                key={folder.id}
                className={`folder-structure__item${isActive ? ' folder-structure__item--active' : ''}`}
                onClick={() => setSelectedFolderId(folder.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') setSelectedFolderId(folder.id);
                }}
            >
                <SelectCheckbox
                    checked={folderBulk.isSelected(folder.id)}
                    onChange={(checked) => folderBulk.toggle(folder.id, checked)}
                    label={`Select ${folder.name}`}
                />
                {renderRowIcon(folder.imageUrl, folder.name, isActive)}
                <span className="folder-structure__item-name">{folder.name}</span>
                {renderRowActions(folder.name, () => openEditModal('folder', folder), () => openDeleteModal('folder', folder))}
            </div>
        );
    };

    // One nested sub folder and, when it is open, everything inside it (down to the last level)
    const renderNode = (root: SubFolderRecord, node: FolderNode, path: number[]): ReactNode => {
        const key = node.id || `${root.id}/${path.join('.')}`;
        const isExpanded = expandedKeys.has(key);
        return (
            <div key={key} className="folder-structure__group">
                <div
                    className="folder-structure__item folder-structure__item--plain folder-structure__item--toggle folder-structure__item--nested"
                    onClick={() => toggleExpanded(key)}
                    role="button"
                    tabIndex={0}
                    aria-expanded={isExpanded}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') toggleExpanded(key);
                    }}
                >
                    <span className="folder-structure__chevron">{isExpanded ? <DownOutlined /> : <RightOutlined />}</span>
                    {renderRowIcon(node.imageUrl, node.name, isExpanded)}
                    <span className="folder-structure__item-name">{node.name}</span>
                    {node.subFolders.length > 0 && <span className="folder-structure__count">{node.subFolders.length}</span>}
                    {renderRowActions(node.name, () => openEditNestedModal(root, path), () => openDeleteNestedModal(root, path))}
                </div>
                {isExpanded && renderChildren(root, node.subFolders, path)}
            </div>
        );
    };

    // What is inside the sub folder / nested sub folder at `path`: its nested sub folders and the Add button
    const renderChildren = (root: SubFolderRecord, children: FolderNode[], path: number[]): ReactNode => (
        <div className="folder-structure__nested">
            {children.map((child, index) => renderNode(root, child, [...path, index]))}
            {children.length === 0 && <div className="folder-structure__empty">No nested sub folders yet.</div>}
            {canHaveChildren(path) ? (
                <button
                    type="button"
                    className="school-book__add folder-structure__add-nested"
                    onClick={() => openAddNestedModal(root, path, path.length === 0 ? root.id : getNodeAt(root.subFolders, path)?.id || `${root.id}/${path.join('.')}`)}
                >
                    <PlusOutlined /> Add Nested Sub Folder
                </button>
            ) : (
                <div className="folder-structure__empty">Last level ({MAX_FOLDER_DEPTH}) reached.</div>
            )}
        </div>
    );

    const renderSubFolder = (subFolder: SubFolderRecord) => {
        const isExpanded = expandedKeys.has(subFolder.id);
        return (
            <div key={subFolder.id} className="folder-structure__group">
                <div
                    className="folder-structure__item folder-structure__item--plain folder-structure__item--toggle"
                    onClick={() => toggleExpanded(subFolder.id)}
                    role="button"
                    tabIndex={0}
                    aria-expanded={isExpanded}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') toggleExpanded(subFolder.id);
                    }}
                >
                    <span className="folder-structure__chevron">{isExpanded ? <DownOutlined /> : <RightOutlined />}</span>
                    <SelectCheckbox
                        checked={subFolderBulk.isSelected(subFolder.id)}
                        onChange={(checked) => subFolderBulk.toggle(subFolder.id, checked)}
                        label={`Select ${subFolder.name}`}
                    />
                    {renderRowIcon(subFolder.imageUrl, subFolder.name, isExpanded)}
                    <span className="folder-structure__item-name">{subFolder.name}</span>
                    {subFolder.subFolders.length > 0 && <span className="folder-structure__count">{subFolder.subFolders.length}</span>}
                    {renderRowActions(subFolder.name, () => openEditModal('subfolder', subFolder), () => openDeleteModal('subfolder', subFolder))}
                </div>

                {isExpanded && renderChildren(subFolder, subFolder.subFolders, [])}
            </div>
        );
    };

    return (
        <div className="folder-structure">
            <ToastMessages messages={toastMessages} onMessageClose={hideToast} />

            <div className="folder-structure__layout">
                {/* Folders */}
                <section className="folder-structure__panel folder-structure__panel--folders">
                    <div className="folder-structure__head">
                        <span className="folder-structure__select-all">
                            {renderSelectAll(folderBulk, folders.map((folder) => folder.id), 'Select all folders')}
                            <span className="folder-structure__title">Folders</span>
                        </span>
                        <button type="button" className="school-book__add" onClick={() => openAddModal('folder')}>
                            <PlusOutlined /> Add Folder
                        </button>
                    </div>
                    <div className="folder-structure__bulk">
                        <BulkDeleteBar {...folderBulk.barProps} />
                    </div>

                    {/* Only this list scrolls when there are many folders - the page and the header above stay put */}
                    <div className="folder-structure__list">
                        <Spin spinning={foldersLoading}>
                            {folders.length === 0 && !foldersLoading ? (
                                <div className="folder-structure__empty">No folders yet. Use "Add Folder" to create the first one.</div>
                            ) : (
                                folders.map(renderFolder)
                            )}
                        </Spin>
                    </div>
                </section>

                {/* Sub folders of the selected folder */}
                <section className="folder-structure__panel folder-structure__panel--subs">
                    <div className="folder-structure__head">
                        <span className="folder-structure__select-all">
                            {selectedFolder && renderSelectAll(subFolderBulk, subFolders.map((subFolder) => subFolder.id), 'Select all sub folders')}
                            <span className="folder-structure__title">
                                {selectedFolder ? <>Sub Folders in "{toTitleCase(selectedFolder.name)}"</> : 'Sub Folders'}
                            </span>
                        </span>
                        {selectedFolder && (
                            <span className="bulk-header-actions">
                                <BulkDeleteBar {...subFolderBulk.barProps} />
                                <button type="button" className="school-book__add" onClick={() => openAddModal('subfolder')}>
                                    <PlusOutlined /> Add Sub Folder
                                </button>
                            </span>
                        )}
                    </div>

                    {!selectedFolder ? (
                        <div className="folder-structure__empty">Select a folder to see its sub folders.</div>
                    ) : (
                        <Spin spinning={subFoldersLoading}>
                            {subFolders.length === 0 && !subFoldersLoading ? (
                                <div className="folder-structure__empty">No sub folders yet. Use "Add Sub Folder" to create one.</div>
                            ) : (
                                subFolders.map(renderSubFolder)
                            )}
                        </Spin>
                    )}
                </section>
            </div>

            {/* Add / Edit (a folder or a sub folder) */}
            <PopupModal
                open={isModalVisible}
                onClose={closeModal}
                onSubmit={handleSubmit}
                title={modalTitle}
                subtitle=""
                primaryButtonText={isEdit ? 'Update' : 'Create'}
                secondaryButtonText="Cancel"
                showFooter={true}
                primaryButtonLoading={isSaving}
                primaryButtonDisabled={isSaving}
                contentHeight="auto"
                minHeight={150}
                maxHeight="calc(100vh - 200px)"
            >
                <div style={{ padding: '0 8px' }}>
                    <InputFields
                        fields={[FOLDER_NAME_FIELD]}
                        values={{ name }}
                        errors={nameError ? { name: nameError } : {}}
                        onChange={handleNameChange}
                        disabled={isSaving}
                    />
                    {/* Optional image; when editing, the saved one is shown until it is removed */}
                    {existingImageUrl && imageFileList.length === 0 && !removingImage ? (
                        <div className="folder-image-preview">
                            <label className="folder-image-preview__label">Image</label>
                            <div className="folder-image-preview__box">
                                <img className="folder-image-preview__img" src={existingImageUrl} alt={name || 'Saved image'} />
                                <button
                                    type="button"
                                    className="folder-image-preview__remove"
                                    onClick={() => setRemovingImage(true)}
                                    aria-label="Remove image"
                                    disabled={isSaving}
                                >
                                    <CloseCircleFilled />
                                </button>
                            </div>
                        </div>
                    ) : (
                        <FileUploadSection
                            label="Image"
                            acceptedFormats="JPG, PNG"
                            allowPasteImage
                            showImagePreview
                            allowedExtensions={['.jpg', '.jpeg', '.png']}
                            fileList={imageFileList}
                            onFileChange={setImageFileList}
                        />
                    )}
                </div>
            </PopupModal>

            {/* Delete confirmation */}
            <PopupModal
                open={isDeleteModalVisible}
                onClose={closeDeleteModal}
                onSubmit={handleDeleteConfirm}
                title="Confirm Deletion"
                subtitle=""
                primaryButtonText="Delete"
                secondaryButtonText="Cancel"
                showFooter={true}
                primaryButtonLoading={isSaving}
                primaryButtonDisabled={isSaving}
                contentHeight="auto"
                minHeight={100}
            >
                <div className="popup-modal__content-content-text">{deleteMessage}</div>
            </PopupModal>
        </div>
    );
};

export default FolderStructure;
