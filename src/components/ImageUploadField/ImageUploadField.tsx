import type { UploadFile } from 'antd';
import { CloseCircleFilled } from '@ant-design/icons';
import FileUploadSection from '../FileUploadSection/FileUploadSection';

export interface ImageUploadFieldProps {
    label: string;
    /** The image already saved; shown until it is removed */
    savedUrl?: string | null;
    /** The saved image was taken away (the upload box shows instead, and the save sends a remove flag) */
    savedRemoved: boolean;
    onRemoveSaved: () => void;
    /** A newly picked / pasted image */
    fileList: UploadFile[];
    onFileChange: (files: UploadFile[]) => void;
    disabled?: boolean;
    /** Extra hint under the label, e.g. the size the image should be */
    hint?: string;
}

// An optional image: the saved one with a remove button, or the upload box (JPG / PNG, pick or paste) with a preview
const ImageUploadField = ({ label, savedUrl, savedRemoved, onRemoveSaved, fileList, onFileChange, disabled, hint }: ImageUploadFieldProps) => (
    <div className="image-upload-field">
        {savedUrl && !savedRemoved && fileList.length === 0 ? (
            <div className="folder-image-preview">
                <label className="folder-image-preview__label">{label}</label>
                <div className="folder-image-preview__box">
                    <img className="folder-image-preview__img" src={savedUrl} alt={label} />
                    <button
                        type="button"
                        className="folder-image-preview__remove"
                        onClick={onRemoveSaved}
                        aria-label={`Remove ${label.toLowerCase()}`}
                        disabled={disabled}
                    >
                        <CloseCircleFilled />
                    </button>
                </div>
            </div>
        ) : (
            <FileUploadSection
                label={label}
                acceptedFormats="JPG, PNG"
                allowPasteImage
                showImagePreview
                allowedExtensions={['.jpg', '.jpeg', '.png']}
                fileList={fileList}
                onFileChange={onFileChange}
            />
        )}
        {hint && <div className="image-upload-field__hint">{hint}</div>}
    </div>
);

export default ImageUploadField;
