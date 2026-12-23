import { useCallback, useEffect, useState } from 'react';
import superSalesAPI from '../../services/LearningAPI';
import { ALL_FILTER, statusNeedsDetails, type BookOrderRecord } from './Constant';
import { REFUND_STATUS_COMPLETED, type RefundTarget } from '../UserDetail/Constants';

const errorText = (error: any, fallback: string) => error?.response?.data?.message || error?.message || fallback;

interface Toasts {
    showSuccess: (message: string) => void;
    showError: (message: string) => void;
}

// Orders tab: every student's Paid / Sale book orders; the admin verifies or rejects the payment and, for a Sale book,
// moves it to Packed and Shipped (with courier details); the student confirms delivery. The student gets a push for each
// change. An overpaid order's excess is refunded with the same popup as a course / syllabus refund.
export const useBookStallOrders = ({ showSuccess, showError }: Toasts, active: boolean) => {
    const [records, setRecords] = useState<BookOrderRecord[]>([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [searchValue, setSearchValue] = useState('');
    // Every order by default: "All statuses" and "Paid & Sale"
    const [statusFilter, setStatusFilter] = useState(ALL_FILTER);
    const [typeFilter, setTypeFilter] = useState(ALL_FILTER);

    const [selected, setSelected] = useState<BookOrderRecord | null>(null);
    // The open order is only getting the details of a status picked in the table (not the full Order Details)
    const [isQuickUpdate, setIsQuickUpdate] = useState(false);
    // The table row whose status is being saved
    const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
    const [status, setStatus] = useState('');
    const [rejectReason, setRejectReason] = useState('');
    const [cancelReason, setCancelReason] = useState('');
    const [courierLink, setCourierLink] = useState('');
    const [courierNumber, setCourierNumber] = useState('');
    const [sendPush, setSendPush] = useState(true);
    const [error, setError] = useState('');

    const loadRecords = useCallback(async () => {
        setLoading(true);
        try {
            const res = await superSalesAPI.searchBookStallOrders({
                searchTerm: searchValue.trim() || undefined,
                // "all" means no filter, so it isn't sent
                status: statusFilter && statusFilter !== ALL_FILTER ? statusFilter : undefined,
                bookStallType: typeFilter && typeFilter !== ALL_FILTER ? typeFilter : undefined,
                pageNumber: currentPage,
                pageSize,
            });
            const page = res?.data?.data;
            setRecords(Array.isArray(page?.items) ? page.items : []);
            setTotal(page?.totalCount ?? 0);
        } catch (err: any) {
            showError(errorText(err, 'Failed to load orders'));
        } finally {
            setLoading(false);
        }
    }, [searchValue, statusFilter, typeFilter, currentPage, pageSize, showError]);

    useEffect(() => {
        if (active) loadRecords();
    }, [active, loadRecords]);

    const handlePaginationChange = (page: number, newPageSize: number) => {
        if (newPageSize !== pageSize) {
            setPageSize(newPageSize);
            setCurrentPage(1);
            return;
        }
        setCurrentPage(page);
    };

    const openOrder = (order: BookOrderRecord) => {
        setSelected(order);
        setIsQuickUpdate(false);
        setStatus('');
        setRejectReason(order.rejectReason || '');
        setCancelReason(order.cancelReason || '');
        setCourierLink(order.courierLink || '');
        setCourierNumber(order.courierNumber || '');
        setSendPush(true);
        setError('');
    };

    const closeOrder = () => setSelected(null);

    const courierChanged = Boolean(selected) &&
        (courierLink.trim() !== (selected?.courierLink || '') || courierNumber.trim() !== (selected?.courierNumber || ''));
    // Something to save: a new status, or courier details entered / corrected on a packed or shipped order
    const canSave = Boolean(status) || ((selected?.status === 'Packed' || selected?.status === 'Shipped') && courierChanged);

    // Saves a status and tells the admin; throws when the API refuses it
    const saveStatus = async (order: BookOrderRecord, target: string, push: boolean, details: { rejectReason?: string; cancelReason?: string; courierLink: string; courierNumber: string }) => {
        const isSale = order.bookStallType === 'Sale';
        // Every field goes on every update: a reason only for its own status, courier details only for a Sale book
        const res = await superSalesAPI.updateBookStallOrderStatus(order.orderId, {
            status: target,
            rejectReason: target === 'Rejected' ? (details.rejectReason ?? '').trim() : '',
            cancelReason: target === 'Cancelled' ? (details.cancelReason ?? '').trim() : '',
            courierLink: isSale ? details.courierLink.trim() : '',
            courierNumber: isSale ? details.courierNumber.trim() : '',
            sendPush: push,
        });
        const saved = res?.data?.data;
        const pushNote = saved?.sendPush && saved?.pushStatus && saved.pushStatus !== 'Sent' && saved?.pushMessage
            ? ` (push: ${saved.pushMessage})` : '';
        showSuccess((res?.data?.message || 'Order status updated successfully') + pushNote);
    };

    // A status picked in the table: saved straight away, or - when it needs courier details or a reason - after its popup.
    // The row keeps showing the saved status until then, so closing the popup changes nothing
    const handleQuickStatus = async (order: BookOrderRecord, target: string) => {
        if (updatingOrderId || !target || target === order.status) return;
        if (statusNeedsDetails(target)) {
            openOrder(order);
            setStatus(target);
            setIsQuickUpdate(true);
            return;
        }
        setUpdatingOrderId(order.orderId);
        try {
            await saveStatus(order, target, true, { courierLink: order.courierLink || '', courierNumber: order.courierNumber || '' });
            await loadRecords();
        } catch (err: any) {
            showError(errorText(err, 'Failed to update the order'));
        } finally {
            setUpdatingOrderId(null);
        }
    };

    const handleSave = async () => {
        if (!selected || !canSave) return;
        const target = status || selected.status;
        if (target === 'Shipped' && !courierLink.trim() && !courierNumber.trim()) {
            setError('Enter the courier link or courier number to mark the order as Shipped');
            return;
        }
        if (courierLink.trim() && !/^https?:\/\/\S+$/i.test(courierLink.trim())) {
            setError('Enter a valid courier link starting with http:// or https://');
            return;
        }
        setError('');
        setIsSaving(true);
        try {
            await saveStatus(selected, target, sendPush, { rejectReason, cancelReason, courierLink, courierNumber });
            closeOrder();
            await loadRecords();
        } catch (err: any) {
            setError(errorText(err, 'Failed to update the order'));
        } finally {
            setIsSaving(false);
        }
    };

    // Excess payment refund: the admin sends the money back first, then records it here with the refund's reference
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
        if (!isRefunding) setRefundTarget(null);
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
        setIsRefunding(true);
        try {
            const res = await superSalesAPI.refundBookStallOrderExcess(refundTarget.id, {
                refundStatus: REFUND_STATUS_COMPLETED,
                refundReference: reference,
                sendPush: refundSendPush,
            });
            const saved: BookOrderRecord | undefined = res?.data?.data;
            const pushNote = saved?.sendPush && saved?.pushStatus && saved.pushStatus !== 'Sent' && saved?.pushMessage
                ? ` (push: ${saved.pushMessage})` : '';
            showSuccess((res?.data?.message || 'Refund recorded successfully') + pushNote);
            setRefundTarget(null);
            // The open order shows the refund straight away; the list is reloaded for its tags
            if (saved) setSelected((current) => (current && current.orderId === saved.orderId ? { ...current, ...saved } : current));
            await loadRecords();
        } catch (err: any) {
            setRefundError(errorText(err, 'Failed to record the refund'));
        } finally {
            setIsRefunding(false);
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
        statusFilter,
        typeFilter,
        handlePaginationChange,
        handleSearchChange: (_name: string, value: string) => { setSearchValue(value); setCurrentPage(1); },
        handleStatusFilterChange: (value: string) => { setStatusFilter(value); setCurrentPage(1); },
        handleTypeFilterChange: (value: string) => { setTypeFilter(value); setCurrentPage(1); },

        selected,
        isQuickUpdate,
        updatingOrderId,
        handleQuickStatus,
        openOrder,
        closeOrder,
        status,
        setStatus,
        rejectReason,
        setRejectReason,
        cancelReason,
        setCancelReason,
        courierLink,
        setCourierLink,
        courierNumber,
        setCourierNumber,
        sendPush,
        setSendPush,
        error,
        canSave,
        handleSave,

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
    };
};
