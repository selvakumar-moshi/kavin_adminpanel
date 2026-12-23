import { useState } from 'react';
import { Select } from 'antd';
import Button from '../../components/Button/Button';
import TableWithPagination from '../../components/Table/TableWithPagination';
import ActionIcons from '../../components/Table/ActionIcons';
import PopupModal from '../../components/PopupModal/PopupModal';
import InputFields from '../../components/InputFields/InputFields';
import DropdownField from '../../components/DropdownField/DropdownField';
import FileUploadSection from '../../components/FileUploadSection/FileUploadSection';
import FileUploadDisplay from '../../components/FileUploadDisplay/FileUploadDisplay';
import ImageUploadField from '../../components/ImageUploadField';
import { ModulePushFields } from '../../components/ModulePushFields';
import Checkbox from '../../components/Checkbox/Checkbox';
import { RichTextEditor } from '../../components/RichTextEditor';
import Tabs from '../../components/Tabs';
import ToastMessages from '../../components/ToastMessages';
import { useToastMessages } from '../../components/ToastMessages/useToastMessages';
import PageTitle from '../../components/PageTitle';
import NoDataFound from '../../components/NoDataFound/NoDataFound';
import PreviousYearQuizFields from '../Quiz/previousYear/PreviousYearQuizFields';
import add_Icon from '../../assets/add_Icon.svg';
import { useBookStallBooks } from './useBookStallBooks';
import { useBookStallOrders } from './useBookStallOrders';
import InsideImagesUpload from './InsideImagesUpload';
import OrderDetails from './OrderDetails';
import { ExcessRefundModal } from '../UserDetail/ExcessRefund';
import {
    BOOK_AMOUNT_FIELDS,
    BOOK_IMAGE_LABEL,
    BOOK_DESCRIPTION_FIELD,
    BOOK_INSIDE_IMAGES_LABEL,
    BOOK_PDF_FIELD,
    BOOK_SAMPLE_FRONT_IMAGE_LABEL,
    BOOK_SEARCH_FIELDS,
    BOOK_TITLE_FIELDS,
    BOOK_TYPE_FIELD,
    BOOK_TYPE_FILTER_OPTIONS,
    IMAGE_EXTENSIONS,
    IMAGE_MAX_SIZE_MB,
    MAX_INSIDE_IMAGES,
    ORDER_CANCEL_REASON_FIELDS,
    ORDER_COURIER_FIELDS,
    ORDER_REJECT_REASON_FIELDS,
    ORDER_SEARCH_FIELDS,
    ORDER_STATUS_FIELD,
    ORDER_STATUS_FILTER_OPTIONS,
    ORDER_TYPE_FILTER_OPTIONS,
    STATUS_POPUP_TEXT,
    SEND_PUSH_TO_STUDENT_LABEL,
    getBookColumns,
    getOrderColumns,
    nextStatuses,
    noNextStatusMessage,
    renderStatus,
    statusLabel,
    type BookOrderRecord,
    type BookRecord,
} from './Constant';

const toText = (value: string | string[]) => (Array.isArray(value) ? value[0] || '' : value || '');

const BookStallPage = () => {
    const toasts = useToastMessages();
    const [activeTab, setActiveTab] = useState('books');
    const books = useBookStallBooks(toasts);
    const orders = useBookStallOrders(toasts, activeTab === 'orders');

    const bookColumns = [
        ...getBookColumns(),
        {
            title: 'Actions',
            key: 'actions',
            render: (_: unknown, record: BookRecord) => (
                <ActionIcons
                    actions={['edit', 'delete']}
                    record={record}
                    onActionClick={(action) => (action.toLowerCase() === 'edit' ? books.openEditModal(record) : books.openDeleteModal(record))}
                />
            ),
        },
    ];

    // The status as a dropdown of the next steps, or a plain tag once the admin can't change it
    const renderOrderStatus = (record: BookOrderRecord) => {
        const next = nextStatuses(record);
        if (next.length === 0) return renderStatus(record.status);
        return (
            <Select
                className="book-stall__row-status"
                popupClassName="book-stall-popup"
                size="small"
                value={record.status}
                options={[record.status, ...next].map((s) => ({ value: s, label: renderStatus(s) }))}
                onChange={(value) => orders.handleQuickStatus(record, value)}
                loading={orders.updatingOrderId === record.orderId}
                disabled={Boolean(orders.updatingOrderId)}
                popupMatchSelectWidth={false}
                aria-label={`Change status of ${record.bookTitle || 'the order'}`}
            />
        );
    };

    const orderColumns = [
        ...getOrderColumns(renderOrderStatus),
        {
            title: 'Actions',
            key: 'actions',
            render: (_: unknown, record: BookOrderRecord) => (
                <ActionIcons actions={['view']} record={record} onActionClick={() => orders.openOrder(record)} />
            ),
        },
    ];

    const tabs = (
        <Tabs
            items={[{ key: 'books', label: 'Books' }, { key: 'orders', label: 'Orders' }]}
            activeKey={activeTab}
            onChange={setActiveTab}
        />
    );

    const order = orders.selected;
    const choices = order ? nextStatuses(order) : [];
    // Courier details: a Sale book, being packed / shipped (they can be entered at Packed and corrected after shipping)
    const showCourier = order?.bookStallType === 'Sale' &&
        (['Packed', 'Shipped'].includes(orders.status) || (!orders.isQuickUpdate && ['Packed', 'Shipped', 'Delivered'].includes(order.status)));

    // The reason or courier details of the chosen status, and the push
    const statusDetails = order && (
        <>
            {orders.status === 'Rejected' && (
                <InputFields
                    fields={ORDER_REJECT_REASON_FIELDS}
                    values={{ rejectReason: orders.rejectReason }}
                    onChange={(_, value) => orders.setRejectReason(value)}
                    disabled={orders.isSaving}
                />
            )}
            {orders.status === 'Cancelled' && (
                <InputFields
                    fields={ORDER_CANCEL_REASON_FIELDS}
                    values={{ cancelReason: orders.cancelReason }}
                    onChange={(_, value) => orders.setCancelReason(value)}
                    disabled={orders.isSaving}
                />
            )}
            {showCourier && (
                <InputFields
                    fields={ORDER_COURIER_FIELDS}
                    values={{ courierLink: orders.courierLink, courierNumber: orders.courierNumber }}
                    onChange={(name, value) => (name === 'courierLink' ? orders.setCourierLink(value) : orders.setCourierNumber(value))}
                    disabled={orders.isSaving || order.status === 'Delivered'}
                />
            )}
            <Checkbox label={SEND_PUSH_TO_STUDENT_LABEL} checked={orders.sendPush} onChange={orders.setSendPush} disabled={orders.isSaving} />
            {orders.error && <div className="book-stall__error">{orders.error}</div>}
        </>
    );

    return (
        <div className="notification-container book-stall">
            <ToastMessages messages={toasts.messages} onMessageClose={toasts.hideToast} />
            <div className="report_main">
                <PageTitle title="Book Stall" />
                {activeTab === 'books' && (
                    <Button icon={<img src={add_Icon} alt="add-icon" />} variant="primary" className="page-title__button" onClick={books.openCreateModal}>
                        Add Book
                    </Button>
                )}
            </div>

            {activeTab === 'books' ? (
                <>
                    <div className="report_main">
                        {tabs}
                        <div className="dl_filter_main2 book-stall__filters">
                            <Select
                                className="book-stall__filter"
                                popupClassName="book-stall-popup"
                                value={books.typeFilter}
                                options={BOOK_TYPE_FILTER_OPTIONS}
                                onChange={books.handleTypeFilterChange}
                            />
                            <InputFields fields={BOOK_SEARCH_FIELDS} onChange={books.handleSearchChange} values={{ search: books.searchValue }} />
                        </div>
                    </div>
                    <TableWithPagination
                        columns={bookColumns}
                        dataSource={books.records.map((r) => ({ ...r, key: r.bookId }))}
                        loading={books.loading}
                        currentPage={books.currentPage}
                        pageSize={books.pageSize}
                        total={books.total}
                        onPageChange={books.handlePaginationChange}
                        locale={{ emptyText: <NoDataFound type="nodata" description="No books found" style={{ height: 'unset' }} /> }}
                    />
                </>
            ) : (
                <>
                    <div className="report_main">
                        {tabs}
                        <div className="dl_filter_main2 book-stall__filters">
                            <Select
                                className="book-stall__filter book-stall__filter--wide"
                                popupClassName="book-stall-popup"
                                value={orders.statusFilter}
                                options={ORDER_STATUS_FILTER_OPTIONS}
                                onChange={orders.handleStatusFilterChange}
                            />
                            <Select
                                className="book-stall__filter"
                                popupClassName="book-stall-popup"
                                value={orders.typeFilter}
                                options={ORDER_TYPE_FILTER_OPTIONS}
                                onChange={orders.handleTypeFilterChange}
                            />
                            <InputFields fields={ORDER_SEARCH_FIELDS} onChange={orders.handleSearchChange} values={{ search: orders.searchValue }} />
                        </div>
                    </div>
                    <TableWithPagination
                        columns={orderColumns}
                        dataSource={orders.records.map((r) => ({ ...r, key: r.orderId }))}
                        loading={orders.loading}
                        currentPage={orders.currentPage}
                        pageSize={orders.pageSize}
                        total={orders.total}
                        onPageChange={orders.handlePaginationChange}
                        locale={{ emptyText: <NoDataFound type="nodata" description="No orders found" style={{ height: 'unset' }} /> }}
                    />
                </>
            )}

            {/* Add / Edit book - every field is optional */}
            <PopupModal
                className="book-stall-modal"
                open={books.isModalVisible}
                onClose={books.closeModal}
                onSubmit={books.handleSubmit}
                title={books.selected ? 'Edit Book' : 'Add Book'}
                subtitle=""
                primaryButtonText={books.selected ? 'Update' : 'Create'}
                secondaryButtonText="Cancel"
                showFooter={true}
                primaryButtonLoading={books.isSaving}
                primaryButtonDisabled={books.isSaving}
                contentHeight="auto"
                minHeight={430}
                maxHeight="calc(100vh - 200px)"
            >
                <div className="book-stall__form">
                    <DropdownField
                        fields={[{ ...BOOK_TYPE_FIELD, disabled: books.isSaving }]}
                        values={{ bookStallType: books.values.bookStallType }}
                        onChange={(_, value) => books.handleChange('bookStallType', value)}
                    />
                    <InputFields
                        fields={BOOK_TITLE_FIELDS}
                        values={books.values}
                        errors={books.errors}
                        onChange={books.handleChange}
                        disabled={books.isSaving}
                    />
                    <RichTextEditor
                        {...BOOK_DESCRIPTION_FIELD}
                        value={books.values.description || ''}
                        onChange={(value) => books.handleChange('description', value)}
                        disabled={books.isSaving}
                    />
                    {!books.isFree && (
                        <InputFields
                            fields={BOOK_AMOUNT_FIELDS}
                            values={books.values}
                            errors={books.errors}
                            onChange={books.handleChange}
                            disabled={books.isSaving}
                        />
                    )}
                    <PreviousYearQuizFields
                        {...books.folderSelector}
                        optional
                        disabled={books.isSaving}
                        onFolderChange={books.folderSelector.handleFolderChange}
                        onLevelChange={books.folderSelector.handleLevelChange}
                    />

                    {/* A Sale book has no cover image: its sample images are shown instead */}
                    {!books.isSale && (
                        <ImageUploadField label={BOOK_IMAGE_LABEL} disabled={books.isSaving} {...books.coverImageProps} />
                    )}

                    {books.hasSavedPdf && books.pdfList.length === 0 ? (
                        <FileUploadDisplay
                            label={BOOK_PDF_FIELD.label}
                            fileName={books.selected?.fileName || BOOK_PDF_FIELD.label}
                            onDelete={books.removeSavedPdf}
                        />
                    ) : (
                        <FileUploadSection
                            label={BOOK_PDF_FIELD.label}
                            maxSize={BOOK_PDF_FIELD.maxSize}
                            acceptedFormats={BOOK_PDF_FIELD.acceptedFormats}
                            allowedExtensions={BOOK_PDF_FIELD.allowedExtensions}
                            fileList={books.pdfList}
                            onFileChange={books.setPdfList}
                        />
                    )}

                    {/* Sample pages of a Paid or Sale book */}
                    {books.hasSamples && (
                        <>
                            <ImageUploadField label={BOOK_SAMPLE_FRONT_IMAGE_LABEL} disabled={books.isSaving} {...books.frontImageProps} />
                            <InsideImagesUpload
                                label={BOOK_INSIDE_IMAGES_LABEL}
                                items={books.insideItems}
                                onChange={books.setInsideItems}
                                max={MAX_INSIDE_IMAGES}
                                allowedExtensions={IMAGE_EXTENSIONS}
                                maxSizeMb={IMAGE_MAX_SIZE_MB}
                                disabled={books.isSaving}
                            />
                            {books.errors.inside && <div className="book-stall__error">{books.errors.inside}</div>}
                        </>
                    )}

                    <ModulePushFields {...books.modulePushProps} disabled={books.isSaving} />
                </div>
            </PopupModal>

            {/* Delete book */}
            <PopupModal
                className="book-stall-modal"
                open={books.isDeleteModalVisible}
                onClose={books.closeDeleteModal}
                onSubmit={books.handleDeleteConfirm}
                title="Confirm Deletion"
                subtitle=""
                primaryButtonText="Delete"
                secondaryButtonText="Cancel"
                showFooter={true}
                primaryButtonLoading={books.isSaving}
                primaryButtonDisabled={books.isSaving}
                contentHeight="auto"
                minHeight={100}
            >
                <div className="popup-modal__content-content-text">
                    Are you sure you want to delete the book <b>"{books.selected?.title || 'Untitled'}"</b>?
                </div>
            </PopupModal>

            {/* Order: student, payment, delivery, and the status change */}
            <PopupModal
                className="book-stall-modal"
                open={Boolean(order) && !orders.isQuickUpdate}
                onClose={orders.closeOrder}
                onSubmit={orders.handleSave}
                title="Order Details"
                subtitle=""
                width={760}
                primaryButtonText="Save"
                secondaryButtonText="Close"
                showFooter={true}
                primaryButtonLoading={orders.isSaving}
                primaryButtonDisabled={orders.isSaving || !orders.canSave}
                contentHeight="auto"
                minHeight={300}
                maxHeight="calc(100vh - 200px)"
            >
                {order && (
                    <div className="book-stall__order">
                        <OrderDetails order={order} onRefund={orders.openRefundModal} />

                        {/* Update status: the next step, its reason / courier details, and the push */}
                        <section className="order-details__section order-details__section--action">
                            <div className="order-details__section-head"><h4>Update Status</h4></div>
                        {choices.length > 0 ? (
                            <DropdownField
                                fields={[{
                                    ...ORDER_STATUS_FIELD,
                                    options: choices.map((s) => ({ value: s, label: statusLabel(s) })),
                                    disabled: orders.isSaving,
                                }]}
                                values={{ status: orders.status }}
                                onChange={(_, value) => orders.setStatus(toText(value))}
                            />
                        ) : (
                            <div className="book-stall__muted">{noNextStatusMessage(order)}</div>
                        )}
                            {statusDetails}
                        </section>
                    </div>
                )}
            </PopupModal>

            {/* A status picked in the Orders table that needs courier details or a reason; Cancel leaves the order as it was */}
            <PopupModal
                className="book-stall-modal"
                open={Boolean(order) && orders.isQuickUpdate}
                onClose={orders.closeOrder}
                onSubmit={orders.handleSave}
                title={STATUS_POPUP_TEXT[orders.status]?.title}
                subtitle=""
                primaryButtonText={STATUS_POPUP_TEXT[orders.status]?.button}
                secondaryButtonText="Cancel"
                showFooter={true}
                primaryButtonLoading={orders.isSaving}
                primaryButtonDisabled={orders.isSaving}
                contentHeight="auto"
                minHeight={150}
            >
                {order && (
                    <div className="book-stall__form">
                        <div className="book-stall__muted">
                            {[order.bookTitle, order.studentName, order.applicationNo].filter(Boolean).join(' · ')}
                        </div>
                        {statusDetails}
                    </div>
                )}
            </PopupModal>

            {/* Excess payment refund of the open order (shared with the user page) */}
            <ExcessRefundModal
                target={orders.refundTarget}
                reference={orders.refundReference}
                sendPush={orders.refundSendPush}
                error={orders.refundError}
                saving={orders.isRefunding}
                onReferenceChange={orders.handleRefundReferenceChange}
                onSendPushChange={orders.setRefundSendPush}
                onClose={orders.closeRefundModal}
                onSubmit={orders.handleRefundSubmit}
            />
        </div>
    );
};

export default BookStallPage;
