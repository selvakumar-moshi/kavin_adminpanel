
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Select, Spin } from "antd";
import { LoadingOutlined, SearchOutlined } from "@ant-design/icons";

export interface DropdownOption {
  value: string;
  label: string;
  title?: string;
  disabled?: boolean;
  /** Small pill shown to the right of the label (e.g. "Purchased") without changing the searchable label text. */
  badge?: string;
}

export interface DropdownField {
  name: string;
  label: string;
  placeholder: string;
  required?: boolean;
  options: DropdownOption[];
  rules?: any[];
  onChange?: (value: string | string[]) => void;
  mode?: 'multiple' | 'tags';
  value?: string | string[];
  disabled?: boolean;
  loading?: boolean;
  /** Defaults to true; set false to hide the clear ("x") icon for this field. */
  allowClear?: boolean;
  showSearch?: boolean;
  filterOption?: boolean | ((input: string, option: any) => boolean);
  onSearch?: (value: string) => void;
  selectHoverTitle?: string;
  /** Shown in the dropdown when there are no options (replaces default “No data”). */
  noOptionsContent?: React.ReactNode;
   /** Custom test ID for the actual input element */
   inputTestId?: string;
   width?: number | string;
}

export interface DropdownFieldProps {
  fields: DropdownField[];
  className?: string;
  values?: Record<string, string | string[]>;
  onChange?: (name: string, value: string | string[]) => void;
  /** When set, matching field names show error styling on the select (border). */
  errors?: Record<string, string>;
  "data-testid"?: string;
}

const DropdownField: React.FC<DropdownFieldProps> = ({
  fields,
  className,
  values = {},
  onChange,
  errors = {},
  "data-testid": dataTestId,
}) => {
  const fieldContainerRefs = useRef<Record<string, HTMLDivElement | null>>({});
  
  const handleChange = (fieldName: string, value: string | string[]) => {
    onChange?.(fieldName, value);
    
    const field = fields.find(f => f.name === fieldName);
    field?.onChange?.(value);
  };

  // The field whose option list is open
  const [openField, setOpenField] = useState<string | null>(null);

  // The option list is drawn over the page, so scrolling a modal would carry it past the modal's edge along with its
  // field. It closes once the field moves by more than its own height (a smaller nudge just brings the field into view).
  useEffect(() => {
    const container = openField ? fieldContainerRefs.current[openField] : null;
    const scroller = container?.closest(".popup-modal__content");
    const select = container?.querySelector(".ant-select");
    if (!scroller || !select) return;
    const start = select.getBoundingClientRect();
    const closeWhenMoved = () => {
      if (Math.abs(select.getBoundingClientRect().top - start.top) > start.height) setOpenField(null);
    };
    scroller.addEventListener("scroll", closeWhenMoved, { passive: true });
    return () => scroller.removeEventListener("scroll", closeWhenMoved);
  }, [openField]);

  // Default filter option function
  const defaultFilterOption = (input: string, option: any) => {
    return option?.children?.toLowerCase?.().indexOf(input.toLowerCase()) >= 0;
  };

  const applyInputTestIds = useCallback(() => {
    fields.forEach((field) => {
      const container = fieldContainerRefs.current[field.name];
      if (!container) {
        return;
      }
      const input = container.querySelector<HTMLInputElement>(
        "input.ant-select-selection-search-input"
      );
      if (input) {
        const testId = field.inputTestId || `dropdown-input-${field.name}`;
        input.setAttribute("data-testid", testId);
      }
    });
  }, [fields]);

  useEffect(() => {
    const timeoutId = setTimeout(applyInputTestIds, 0);
    return () => clearTimeout(timeoutId);
  }, [applyInputTestIds, values]);

  return (
    <div className={`dropdown-field ${className || ""}`} data-testid={dataTestId}>
      <div className={`dropdown-field__form dropdown-field__form`}>
        {fields.map((field) => {
          const hasError = Boolean(errors[field.name]);
          const isSearchable = field.showSearch !== false;
          return (
          <div key={field.name} className="dropdown-field__field" 
          ref={(el) => {
            fieldContainerRefs.current[field.name] = el;
          }}
          data-testid={`dropdown-field-${field.name}`}>
            {field.label && (
              <label className="dropdown-field__label">
                {field.label}
                {field.required && <span className="form-fields-section__required">*</span>}
              </label>
            )}
            <Select
              placeholder={field.placeholder}
              title={field.selectHoverTitle}
              className={`dropdown-field__select${isSearchable ? " dropdown-field__select--searchable" : ""}`}
              status={hasError ? "error" : undefined}
              style={field.width !== undefined ? { width: field.width } : undefined}
              prefix={
                isSearchable ? (
                  <SearchOutlined
                    className="dropdown-field__search-prefix-icon"
                    aria-hidden
                  />
                ) : undefined
              }
              suffixIcon={
                field.loading ? (
                  <LoadingOutlined className="dropdown-field__dropdown-icon" spin />
                ) : (
                  <div className="dropdown-field__dropdown-icon">▼</div>
                )
              }
              notFoundContent={
                field.loading ? (
                  <div className="dropdown-field__dropdown-loading">
                    <Spin size="small" />
                  </div>
                ) : field.options.length === 0 && field.noOptionsContent != null ? (
                  field.noOptionsContent
                ) : undefined
              }
              mode={field.mode}
              open={openField === field.name}
              onOpenChange={(open) => setOpenField((current) => (open ? field.name : current === field.name ? null : current))}
              value={
                values[field.name] !== undefined && values[field.name] !== ''
                  ? values[field.name]
                  : (field.mode === 'multiple' ? [] : undefined)
              }
              onChange={(value) => {
                handleChange(field.name, value);
              }}
              disabled={field.disabled}
              loading={field.loading}
              allowClear={field.allowClear !== false}
              showSearch={isSearchable}
              filterOption={isSearchable ? (field.filterOption || defaultFilterOption) : false}
              onSearch={field.onSearch}
              optionFilterProp="children" 
            >
              {field.options.map((option) => (
                <Select.Option
                  key={option.value}
                  value={option.value}
                  title={option.title ?? ""}
                  disabled={option.disabled}
                  data-testid={`dropdown-option-${option.label}`}
                >
                  {option.badge ? (
                    <span className="dropdown-field__option">
                      <span className="dropdown-field__option-label">{option.label}</span>
                      <span className="dropdown-field__option-badge">{option.badge}</span>
                    </span>
                  ) : (
                    option.label
                  )}
                </Select.Option>
              ))}
            </Select>
          </div>
        );
        })}
      </div>
    </div>
  );
};

export default DropdownField;