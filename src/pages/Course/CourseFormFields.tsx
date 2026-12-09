import type { UploadFile } from 'antd';
import InputFields from '../../components/InputFields/InputFields';
import { RichTextEditor } from '../../components/RichTextEditor';
import ImageUploadField from '../../components/ImageUploadField';
import { COURSE_NAME_FIELDS, COURSE_DESCRIPTION_FIELD, COURSE_AMOUNT_FIELDS } from './Constant';

// The optional course picture: the saved one (when editing), or a newly picked image
export interface CourseImageProps {
    savedUrl?: string | null;
    savedRemoved: boolean;
    onRemoveSaved: () => void;
    fileList: UploadFile[];
    onFileChange: (files: UploadFile[]) => void;
}

interface CourseFormFieldsProps {
    values: Record<string, string>;
    errors: Record<string, string>;
    onChange: (name: string, value: string) => void;
    disabled: boolean;
    image: CourseImageProps;
}

// Course name, description (rich text), amount and image, shared by the Add and Edit course forms
const CourseFormFields = ({ values, errors, onChange, disabled, image }: CourseFormFieldsProps) => (
    <>
        <InputFields fields={COURSE_NAME_FIELDS} values={values} errors={errors} onChange={onChange} disabled={disabled} />
        <RichTextEditor
            {...COURSE_DESCRIPTION_FIELD}
            value={values.courseDescription || ''}
            error={errors.courseDescription}
            onChange={(value) => onChange('courseDescription', value)}
            disabled={disabled}
        />
        <InputFields fields={COURSE_AMOUNT_FIELDS} values={values} errors={errors} onChange={onChange} disabled={disabled} />
        <ImageUploadField label="Course Image" disabled={disabled} {...image} />
    </>
);

export default CourseFormFields;
