import { useState } from 'react';
import { Image } from 'antd';
import { FileImageOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons';
import { formatDate } from '../../utils/dateUtils';
import type { BatchPayment } from './Constants';

interface PaymentSliderProps {
    payments: BatchPayment[];
}

const formatAmount = (amount?: number | null) => `₹${Number(amount ?? 0).toLocaleString()}`;

// const paymentStatusLabel = (payment: BatchPayment) => {
//     if (payment.rejectedAt) return 'Rejected';
//     return payment.counted ? 'Counted' : 'Not counted';
// };

// The payments of one batch purchase: one screenshot with left / right arrows to step through them, and the details of
// the shown payment beside it. Clicking the screenshot opens the larger view.
const PaymentSlider = ({ payments }: PaymentSliderProps) => {
    const [selectedIndex, setSelectedIndex] = useState(0);

    if (payments.length === 0) return null;

    const index = Math.min(selectedIndex, payments.length - 1);
    const selected = payments[index];
    const goTo = (next: number) => setSelectedIndex(Math.max(0, Math.min(payments.length - 1, next)));

    return (
        <div className="payment-slider">
            <div className="payment-slider__viewer">
                <div className="payment-slider__stage">
                    {payments.length > 1 && (
                        <button
                            type="button"
                            className="payment-slider__arrow"
                            onClick={() => goTo(index - 1)}
                            disabled={index === 0}
                            aria-label="Previous payment"
                        >
                            <LeftOutlined />
                        </button>
                    )}
                    <div className="payment-card__proof" key={selected.paymentId}>
                        {selected.screenshot ? (
                            <Image src={selected.screenshot} alt="Payment screenshot" className="payment-card__proof-img" preview={{ mask: 'View' }} />
                        ) : (
                            <div className="payment-card__proof-empty">
                                <FileImageOutlined />
                                <span>No screenshot uploaded</span>
                            </div>
                        )}
                    </div>
                    {payments.length > 1 && (
                        <button
                            type="button"
                            className="payment-slider__arrow"
                            onClick={() => goTo(index + 1)}
                            disabled={index === payments.length - 1}
                            aria-label="Next payment"
                        >
                            <RightOutlined />
                        </button>
                    )}
                </div>
                {payments.length > 1 && <div className="payment-slider__count">{index + 1} / {payments.length}</div>}
            </div>

            <dl className="payment-card__details">
                <div className="payment-card__detail">
                    <dt>Amount</dt>
                    <dd>{formatAmount(selected.amount)}</dd>
                </div>
                <div className="payment-card__detail">
                    <dt>Transaction Reference</dt>
                    <dd className="payment-card__value--keep-case">{selected.transactionReference || '-'}</dd>
                </div>
                <div className="payment-card__detail">
                    <dt>Transaction Date</dt>
                    <dd>{selected.transactionDate ? formatDate(selected.transactionDate) : '-'}</dd>
                </div>
                <div className="payment-card__detail">
                    <dt>Uploaded At</dt>
                    <dd>{selected.uploadedAt ? formatDate(selected.uploadedAt) : '-'}</dd>
                </div>
                {/* <div className="payment-card__detail">
                    <dt>Status</dt>
                    <dd>{paymentStatusLabel(selected)}</dd>
                </div> */}
                {selected.rejectedAt && (
                    <div className="payment-card__detail">
                        <dt>Rejected At</dt>
                        <dd>{formatDate(selected.rejectedAt)}</dd>
                    </div>
                )}
            </dl>
        </div>
    );
};

export default PaymentSlider;
