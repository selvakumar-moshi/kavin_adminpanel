import { CheckCircleFilled, ExclamationCircleFilled, InfoCircleOutlined } from '@ant-design/icons';
import PopupModal from '../../components/PopupModal/PopupModal';
import InputFields from '../../components/InputFields/InputFields';
import Checkbox from '../../components/Checkbox/Checkbox';
import Button from '../../components/Button/Button';
import { formatDate } from '../../utils/dateUtils';
import { REFUND_STATUS_COMPLETED, REFUND_REFERENCE_FIELD, type RefundTarget } from './Constants';

const rupees = (value?: number | null) => `₹${Number(value ?? 0).toLocaleString()}`;

// What the refund is for, shown at the top of the modal
const REFUND_KIND_LABELS: Record<RefundTarget['kind'], string> = {
    enrollment: 'Course / Batch',
    syllabus: 'Syllabus Wise',
    bookOrder: 'Book Stall Order',
};

// The refund fields an enrollment, a Syllabus Wise payment and a Book Stall order all carry
export interface ExcessRefundInfo {
    amount?: number | null;
    paidAmount?: number | null;
    excessAmount?: number | null;
    refundStatus?: string | null;
    refundedAmount?: number | null;
    refundReference?: string | null;
    refundedAt?: string | null;
}

const hasExcess = (info: ExcessRefundInfo) => Number(info.excessAmount ?? 0) > 0;
const isRefundCompleted = (info: ExcessRefundInfo) => info.refundStatus === REFUND_STATUS_COMPLETED;

// Card header pill: "Refund due ₹1,000" until refunded, then "Refunded ₹1,000". Nothing when nothing was overpaid.
export const ExcessRefundPill = ({ info }: { info: ExcessRefundInfo }) => {
    if (!hasExcess(info)) return null;
    const completed = isRefundCompleted(info);
    return (
        <span className={`payment-card__amount ${completed ? 'payment-card__amount--refunded' : 'payment-card__amount--excess'}`}>
            {completed ? `Refunded ${rupees(info.refundedAmount ?? info.excessAmount)}` : `Refund due ${rupees(info.excessAmount)}`}
        </span>
    );
};

interface ExcessRefundPanelProps {
    info: ExcessRefundInfo;
    // Course / batch or syllabus plan name, shown in the modal
    target: Omit<RefundTarget, 'amount' | 'paidAmount' | 'excessAmount'>;
    onProcess: (target: RefundTarget) => void;
}

// Inside an open card: the excess payment and its refund, with the Process Refund button until it is refunded
export const ExcessRefundPanel = ({ info, target, onProcess }: ExcessRefundPanelProps) => {
    if (!hasExcess(info)) return null;
    const completed = isRefundCompleted(info);
    const status = info.refundStatus && info.refundStatus !== 'None' ? info.refundStatus : 'Pending';
    return (
        <section className={`excess-refund ${completed ? 'excess-refund--completed' : 'excess-refund--due'}`} aria-label="Excess payment">
            <div className="excess-refund__header">
                {completed ? <CheckCircleFilled className="excess-refund__icon" /> : <ExclamationCircleFilled className="excess-refund__icon" />}
                <div className="excess-refund__heading">
                    <div className="excess-refund__title">{completed ? 'Excess payment refunded' : 'Excess payment to refund'}</div>
                    <div className="excess-refund__subtitle">
                        {completed
                            ? `${rupees(info.refundedAmount ?? info.excessAmount)} was refunded${info.refundedAt ? ` on ${formatDate(info.refundedAt)}` : ''}.`
                            : `The user paid ${rupees(info.excessAmount)} more than the amount due.`}
                    </div>
                </div>
                {!completed && (
                    <Button
                        variant="primary"
                        className="page-title__button"
                        onClick={() => onProcess({
                            ...target,
                            amount: Number(info.amount ?? 0),
                            paidAmount: Number(info.paidAmount ?? 0),
                            excessAmount: Number(info.excessAmount ?? 0),
                        })}
                    >
                        Process Refund
                    </Button>
                )}
            </div>
            <dl className="excess-refund__details">
                <div><dt>Total Amount</dt><dd>{rupees(info.amount)}</dd></div>
                <div><dt>Paid Amount</dt><dd>{rupees(info.paidAmount)}</dd></div>
                <div><dt>Excess Amount</dt><dd className="excess-refund__excess">{rupees(info.excessAmount)}</dd></div>
                <div><dt>Refund Status</dt><dd><span className={`excess-refund__status excess-refund__status--${completed ? 'completed' : 'pending'}`}>{status}</span></dd></div>
                {completed && (
                    <>
                        <div><dt>Refunded Amount</dt><dd>{rupees(info.refundedAmount ?? info.excessAmount)}</dd></div>
                        <div><dt>Refund Reference</dt><dd className="payment-card__value--keep-case">{info.refundReference || '-'}</dd></div>
                        <div><dt>Refunded Date</dt><dd>{info.refundedAt ? formatDate(info.refundedAt) : '-'}</dd></div>
                    </>
                )}
            </dl>
        </section>
    );
};

interface ExcessRefundModalProps {
    target: RefundTarget | null;
    reference: string;
    sendPush: boolean;
    error: string;
    saving: boolean;
    onReferenceChange: (value: string) => void;
    onSendPushChange: (value: boolean) => void;
    onClose: () => void;
    onSubmit: () => void;
}

// Records a refund the admin has already sent: the amount, where it came from, the refund's transaction reference
export const ExcessRefundModal = ({ target, reference, sendPush, error, saving, onReferenceChange, onSendPushChange, onClose, onSubmit }: ExcessRefundModalProps) => (
    <PopupModal
        open={Boolean(target)}
        onClose={onClose}
        onSubmit={onSubmit}
        title="Process Excess Payment Refund"
        subtitle=""
        primaryButtonText={target ? `Mark ${rupees(target.excessAmount)} as Refunded` : 'Mark as Refunded'}
        secondaryButtonText="Cancel"
        showFooter={true}
        primaryButtonLoading={saving}
        primaryButtonDisabled={saving || !reference.trim()}
        primaryButtonTestId="refund-confirm"
        contentHeight="auto"
        minHeight={300}
    >
        {target && (
            <div className="excess-refund-modal">
                <div className="excess-refund-modal__for">
                    <span className="excess-refund-modal__for-label">{REFUND_KIND_LABELS[target.kind]}</span>
                    <span className="excess-refund-modal__for-name">{target.name}</span>
                </div>
                <dl className="excess-refund-modal__summary">
                    <div><dt>Total Amount</dt><dd>{rupees(target.amount)}</dd></div>
                    <div><dt>Paid Amount</dt><dd>{rupees(target.paidAmount)}</dd></div>
                    <div className="excess-refund-modal__summary-total"><dt>Amount to Refund</dt><dd>{rupees(target.excessAmount)}</dd></div>
                </dl>
                <InputFields
                    fields={REFUND_REFERENCE_FIELD}
                    values={{ refundReference: reference }}
                    errors={error ? { refundReference: error } : {}}
                    onChange={(_, value) => onReferenceChange(value)}
                    disabled={saving}
                />
                <Checkbox label="Notify the user (push notification)" checked={sendPush} onChange={onSendPushChange} disabled={saving} />
                <p className="excess-refund-modal__note">
                    <InfoCircleOutlined /> Send the refund to the user first (for example by UPI), then record it here with the
                    refund's transaction reference. Once recorded, the refund is marked Completed and can't be processed again.
                </p>
            </div>
        )}
    </PopupModal>
);
