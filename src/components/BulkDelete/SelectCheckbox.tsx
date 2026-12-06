import { useEffect, useRef } from 'react';

interface SelectCheckboxProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    /** Some but not all selected (a "select all" box) */
    indeterminate?: boolean;
    label: string;
    disabled?: boolean;
    className?: string;
}

/**
 * The selection box on a card or row that has its own click (open the course, select the folder, expand a sub folder):
 * clicking or pressing a key on the box only selects, it never triggers the row.
 */
const SelectCheckbox = ({ checked, onChange, indeterminate = false, label, disabled = false, className = '' }: SelectCheckboxProps) => {
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (inputRef.current) inputRef.current.indeterminate = indeterminate && !checked;
    }, [indeterminate, checked]);

    return (
        <span
            className={`bulk-select-checkbox ${className}`.trim()}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
        >
            <input
                ref={inputRef}
                type="checkbox"
                checked={checked}
                disabled={disabled}
                aria-label={label}
                onChange={(event) => onChange(event.target.checked)}
            />
        </span>
    );
};

export default SelectCheckbox;
