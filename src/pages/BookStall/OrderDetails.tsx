import type { ReactNode } from 'react';
import { Tag } from 'antd';
import { formatDate } from '../../utils/dateUtils';
import { formatAmount, renderScreenshot, renderStatus, renderType, type BookOrderRecord } from './Constant';
import { ExcessRefundPanel } from '../UserDetail/ExcessRefund';
import type { RefundTarget } from '../UserDetail/Constants';

// One labelled value inside a section
const Field = ({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) => (
    <div className={`order-details__field${wide ? ' order-details__field--wide' : ''}`}>
        <span className="order-details__label">{label}</span>
        <span className="order-details__value">{children || '-'}</span>
    </div>
);

const Section = ({ title, extra, children }: { title: string; extra?: ReactNode; children: ReactNode }) => (
    <section className="order-details__section">
        <div className="order-details__section-head">
            <h4>{title}</h4>
            {extra}
        </div>
        {children}
    </section>
);

// The read-only part of the Order Details popup: a summary header, then Student, Payment (with the excess refund),
// Payment history and Delivery. onRefund opens the shared "Process Refund" popup
const OrderDetails = ({ order, onRefund }: { order: BookOrderRecord; onRefund: (target: RefundTarget) => void }) => {
    const pending = Number(order.pendingAmount ?? 0);
    const excess = Number(order.excessAmount ?? 0);
    const hasAddress = Boolean(order.deliveryName || order.deliveryPhone || order.deliveryAddress || order.deliveryPincode);
    const hasCourier = Boolean(order.courierLink || order.courierNumber);
    const latestPaymentId = order.payments.length ? order.payments[order.payments.length - 1].paymentId : null;

    return (
        <div className="order-details">
            {/* Summary: which book, its status and when it was ordered */}
            <div className="order-details__summary">
                <div className="order-details__summary-main">
                    <div className="order-details__book">
                        {order.bookTitle || 'Untitled book'} {renderType(order.bookStallType)}
                    </div>
                    <div className="order-details__meta">
                        Ordered on {formatDate(order.createdAt)}
                        {order.paymentMethod && <> · via {order.paymentMethod}</>}
                    </div>
                </div>
                <div className="order-details__status">{renderStatus(order.status)}</div>
            </div>

            {order.rejectReason && order.status === 'Rejected' && (
                <div className="order-details__note order-details__note--danger">
                    <b>Payment rejected:</b> {order.rejectReason}
                </div>
            )}
            {order.cancelReason && order.status === 'Cancelled' && (
                <div className="order-details__note order-details__note--danger">
                    <b>Order cancelled:</b> {order.cancelReason}
                </div>
            )}

            <Section title="Student">
                <div className="order-details__fields">
                    <Field label="Name">{order.studentName}</Field>
                    <Field label="Student ID">{order.applicationNo}</Field>
                    <Field label="Email">{order.studentEmail}</Field>
                    <Field label="Phone">{order.studentPhone}</Field>
                </div>
            </Section>

            <Section title="Payment">
                <div className="order-details__amounts">
                    <div className="order-details__amount">
                        <span>Book Price</span>
                        <b>{formatAmount(order.amount)}</b>
                    </div>
                    <div className="order-details__amount order-details__amount--paid">
                        <span>Amount Paid</span>
                        <b>{formatAmount(order.paidAmount ?? 0)}</b>
                    </div>
                    <div className={`order-details__amount${pending > 0 ? ' order-details__amount--pending' : ''}`}>
                        <span>Pending Amount</span>
                        <b>{formatAmount(pending)}</b>
                    </div>
                    <div className={`order-details__amount${excess > 0 ? ' order-details__amount--excess' : ''}`}>
                        <span>Excess Amount</span>
                        <b>{formatAmount(excess)}</b>
                    </div>
                </div>
                {pending > 0 && (
                    <div className="order-details__hint">
                        {formatAmount(pending)} is still to be paid - the payment can be approved once the full price is paid.
                    </div>
                )}
                {/* Overpaid: the same refund card as a course / syllabus payment - Process Refund until it is recorded */}
                {excess > 0 && (
                    <div className="order-details__refund">
                        <ExcessRefundPanel
                            info={{ ...order, paidAmount: order.paidAmount ?? 0 }}
                            target={{ kind: 'bookOrder', id: order.orderId, name: order.bookTitle || 'Book' }}
                            onProcess={onRefund}
                        />
                    </div>
                )}
            </Section>

            <Section
                title="Payment History"
                extra={<span className="order-details__count">{order.payments.length} payment{order.payments.length === 1 ? '' : 's'}</span>}
            >
                {order.payments.length === 0 ? (
                    <div className="order-details__empty">No payment uploaded yet</div>
                ) : (
                    <div className="order-details__payments">
                        {[...order.payments].reverse().map((p) => (
                            <div key={p.paymentId} className={`order-details__payment${p.counted ? '' : ' order-details__payment--void'}`}>
                                <div className="order-details__payment-amount">
                                    {formatAmount(p.amount)}
                                    {p.paymentId === latestPaymentId && <Tag color="blue">Latest</Tag>}
                                    {!p.counted && <Tag>Not counted</Tag>}
                                </div>
                                <Field label="Transaction ID">{p.transactionReference}</Field>
                                <Field label="Payment Date">{formatDate(p.transactionDate || p.uploadedAt)}</Field>
                                <Field label="Screenshot">{renderScreenshot(p.screenshot)}</Field>
                            </div>
                        ))}
                    </div>
                )}
            </Section>

            {(hasAddress || hasCourier) && (
                <Section title={order.bookStallType === 'Sale' ? 'Delivery' : 'Contact Address'}>
                    <div className="order-details__fields">
                        {hasAddress && (
                            <>
                                <Field label="Name">{order.deliveryName}</Field>
                                <Field label="Phone">{order.deliveryPhone}</Field>
                                <Field label="Address" wide>
                                    {order.deliveryAddress}{order.deliveryPincode ? ` - ${order.deliveryPincode}` : ''}
                                </Field>
                            </>
                        )}
                        {hasCourier && (
                            <>
                                <Field label="Tracking Number">{order.courierNumber}</Field>
                                <Field label="Tracking Link">
                                    {order.courierLink && (
                                        <a href={order.courierLink} target="_blank" rel="noopener noreferrer">Track shipment</a>
                                    )}
                                </Field>
                            </>
                        )}
                    </div>
                </Section>
            )}
        </div>
    );
};

export default OrderDetails;
