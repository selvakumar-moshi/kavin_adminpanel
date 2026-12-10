import { Input } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { filledPassedRows, type PassedStudentRow } from './Constant';

interface TotalPassedListProps {
    rows: PassedStudentRow[];
    errors: Record<string, { name?: string; mark?: string }>;
    disabled?: boolean;
    onAdd: () => void;
    onRemove: (key: string) => void;
    onChange: (key: string, field: 'name' | 'mark', value: string) => void;
}

// Same look as the other form inputs: font, placeholder, orange hover / focus, red error border
const inputClass = (hasError: boolean): string => `form-fields-section__input${hasError ? ' form-fields-section__input--error' : ''}`;

// Total Passed: one row per passed student (name + mark); rows can be added and removed freely
const TotalPassedList = ({ rows, errors, disabled, onAdd, onRemove, onChange }: TotalPassedListProps) => {
    const count = filledPassedRows(rows).length;

    return (
        <div className="app-settings__passed" data-testid="total-passed-list">
            <div className="app-settings__passed-header">
                <span className="app-settings__passed-title">
                    Total Passed
                    <span className="app-settings__passed-count">({count})</span>
                </span>
                <button type="button" className="app-settings__passed-add" onClick={onAdd} disabled={disabled}>
                    <PlusOutlined /> Add
                </button>
            </div>

            <div className="app-settings__passed-list">
                {rows.map((row, index) => (
                    <div key={row.key} className="app-settings__passed-row">
                        <span className="app-settings__passed-index">{index + 1}.</span>
                        <div>
                            <Input
                                placeholder="Student name"
                                className={inputClass(Boolean(errors[row.key]?.name))}
                                value={row.name}
                                status={errors[row.key]?.name ? 'error' : undefined}
                                onChange={(e) => onChange(row.key, 'name', e.target.value)}
                                disabled={disabled}
                                data-testid={`passed-name-${index}`}
                            />
                            {errors[row.key]?.name && <div className="app-settings__passed-error">{errors[row.key]?.name}</div>}
                        </div>
                        <div>
                            <Input
                                placeholder="Mark"
                                inputMode="decimal"
                                className={inputClass(Boolean(errors[row.key]?.mark))}
                                value={row.mark}
                                status={errors[row.key]?.mark ? 'error' : undefined}
                                onChange={(e) => onChange(row.key, 'mark', e.target.value)}
                                disabled={disabled}
                                data-testid={`passed-mark-${index}`}
                            />
                            {errors[row.key]?.mark && <div className="app-settings__passed-error">{errors[row.key]?.mark}</div>}
                        </div>
                        <button
                            type="button"
                            className="app-settings__passed-remove"
                            aria-label={`Remove student ${index + 1}`}
                            onClick={() => onRemove(row.key)}
                            disabled={disabled}
                        >
                            <DeleteOutlined />
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default TotalPassedList;
