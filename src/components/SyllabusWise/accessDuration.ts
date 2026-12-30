import dayjs, { type Dayjs } from 'dayjs';

// The API takes 1 to 120
export const MAX_ACCESS_MONTHS = 120;

// The full months from one day to another. The To Date is included, so 01-Jan to 31-Mar and 01-Jan to 01-Apr are both 3 months.
export const monthsBetween = (from: Dayjs, to: Dayjs): number =>
    dayjs(to).startOf('day').add(1, 'day').diff(dayjs(from).startOf('day'), 'month');

// What is wrong with the two dates, by field name. They are optional, but one needs the other.
export const accessDateErrors = (from?: Dayjs | null, to?: Dayjs | null): Record<string, string> => {
    if (!from && !to) return {};
    if (!from) return { accessFrom: 'Select the From Date too' };
    if (!to) return { accessTo: 'Select the To Date too' };
    if (to.isBefore(from, 'day')) return { accessTo: 'To Date cannot be earlier than From Date' };
    const months = monthsBetween(from, to);
    if (months < 1) return { accessTo: 'The dates must cover at least one full month' };
    if (months > MAX_ACCESS_MONTHS) return { accessTo: `The dates can cover up to ${MAX_ACCESS_MONTHS} months` };
    return {};
};
