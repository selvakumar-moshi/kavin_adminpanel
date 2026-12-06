import { CloseCircleFilled } from '@ant-design/icons';
import Button from '../../components/Button/Button';
import TableWithPagination from '../../components/Table/TableWithPagination';
import ActionIcons from '../../components/Table/ActionIcons';
import PopupModal from '../../components/PopupModal/PopupModal';
import InputFields from '../../components/InputFields/InputFields';
import DropdownField from '../../components/DropdownField/DropdownField';
import FileUploadSection from '../../components/FileUploadSection/FileUploadSection';
import Loader from '../../components/Loader/Loader';
import ToastMessages from '../../components/ToastMessages';
import PageTitle from '../../components/PageTitle';
import NoDataFound from '../../components/NoDataFound/NoDataFound';
import add_Icon from '../../assets/add_Icon.svg';
import { useModuleManagement } from './useModule';
import { BulkDeleteBar, useBulkDelete } from '../../components/BulkDelete';
import { MODULE_INPUT_FIELDS, MODULE_ITEM_TYPE_FIELD, MODULE_SEARCH_FIELDS, type ModuleRecord } from './Constant';

const ModulePage = () => {
    const {
        columns: baseColumns,
        modules,
        total,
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
    } = useModuleManagement();

    const bulkDelete = useBulkDelete({
        resource: 'Module',
        visibleIds: modules.map((module) => module.id),
        onDeleted: (ids) => reloadAfterBulkDelete(ids.length),
        showSuccess,
        showError,
        noun: ['module', 'modules'],
    });

    const columns = [
        ...baseColumns,
        {
            title: 'Actions',
            key: 'actions',
            render: (_: unknown, record: ModuleRecord) => (
                <ActionIcons
                    actions={['edit', 'delete']}
                    onActionClick={(action) => {
                        if (action.toLowerCase() === 'edit') openEditModal(record);
                        else if (action.toLowerCase() === 'delete') openDeleteModal(record);
                    }}
                    record={record}
                />
            ),
        },
    ];

    const header = (
        <div className="report_main">
            <PageTitle title="Modules" />
            <div className="bulk-header-actions">
                <BulkDeleteBar {...bulkDelete.barProps} />
                <Button icon={<img src={add_Icon} alt="add-icon" />} variant="primary" className="page-title__button" onClick={openCreateModal}>
                    Add Module
                </Button>
            </div>
        </div>
    );

    if (loading && modules.length === 0 && !searchValue) {
        return (
            <div className="module-container">
                {header}
                <Loader size="large" spinning={true} fullScreen={false} />
            </div>
        );
    }

    const showSavedImage = Boolean(selectedModule?.moduleImage) && imageFileList.length === 0 && !replacingImage;

    return (
        <div className="module-container">
            <ToastMessages messages={toastMessages} onMessageClose={hideToast} />
            {header}

            <div className="report_main">
                <div className="dl_filter_main2" style={{ marginLeft: 'auto' }}>
                    <InputFields
                        fields={MODULE_SEARCH_FIELDS.map((field) => ({ ...field }))}
                        onChange={(_, value) => setSearchValue(value)}
                        values={{ search: searchValue }}
                    />
                </div>
            </div>

            <TableWithPagination
                columns={columns}
                dataSource={modules.map((module) => ({ ...module, key: module.id }))}
                rowSelection={bulkDelete.rowSelection}
                loading={loading}
                currentPage={currentPage}
                pageSize={pageSize}
                total={total}
                onPageChange={handlePaginationChange}
                locale={{ emptyText: <NoDataFound type="nodata" description="No modules found" style={{ height: 'unset' }} /> }}
            />

            {/* Create / Edit Module */}
            <PopupModal
                open={isModalVisible}
                onClose={closeModal}
                onSubmit={handleSubmit}
                title={selectedModule ? 'Edit Module' : 'Add Module'}
                subtitle=""
                primaryButtonText={selectedModule ? 'Update' : 'Create'}
                secondaryButtonText="Cancel"
                showFooter={true}
                primaryButtonLoading={saving}
                primaryButtonDisabled={saving || !hasFormChanges}
                contentHeight="auto"
                minHeight={430}
                maxHeight="calc(100vh - 200px)"
            >
                <div style={{ padding: '0 8px' }}>
                    <InputFields
                        fields={MODULE_INPUT_FIELDS}
                        values={formValues as unknown as Record<string, string>}
                        errors={formErrors}
                        onChange={handleInputChange}
                        disabled={saving}
                    />
                    <DropdownField
                        fields={[{ ...MODULE_ITEM_TYPE_FIELD, disabled: saving }]}
                        values={{ itemType: formValues.itemType }}
                        onChange={(name, value) => handleInputChange(name, value)}
                    />
                    {/* Optional image; when editing, the saved one is shown until it is removed */}
                    {showSavedImage ? (
                        <div className="folder-image-preview">
                            <label className="folder-image-preview__label">Image</label>
                            <div className="folder-image-preview__box">
                                <img className="folder-image-preview__img" src={selectedModule?.moduleImage || ''} alt={selectedModule?.moduleName} />
                                <button
                                    type="button"
                                    className="folder-image-preview__remove"
                                    onClick={() => setReplacingImage(true)}
                                    aria-label="Remove image"
                                    disabled={saving}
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
                primaryButtonLoading={saving}
                primaryButtonDisabled={saving}
                contentHeight="auto"
                minHeight={100}
            >
                <div className="popup-modal__content-content-text">
                    Are you sure you want to delete the module <b>"{selectedModule?.moduleName}"</b>?
                </div>
            </PopupModal>
        </div>
    );
};

export default ModulePage;
