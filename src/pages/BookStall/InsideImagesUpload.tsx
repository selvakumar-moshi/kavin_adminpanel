import { useEffect, useRef, useState, type ClipboardEvent } from 'react';
import { Upload, message } from 'antd';
import { CloseCircleFilled, SwapOutlined } from '@ant-design/icons';
import upload_Icon from '../../assets/upload_Icon.svg';

// One slot: an image already saved on the book (savedUrl), or a file picked / pasted in this form
export interface InsideImageItem {
    id: string;
    savedUrl?: string;
    file?: File;
}

export interface InsideImagesUploadProps {
    label: string;
    items: InsideImageItem[];
    onChange: (items: InsideImageItem[]) => void;
    max: number;
    allowedExtensions: string[];
    maxSizeMb: number;
    disabled?: boolean;
}

let nextId = 0;
export const newImageItem = (file: File): InsideImageItem => ({ id: `new-${Date.now()}-${nextId++}`, file });

const extensionOf = (name: string) => {
    const dot = name.lastIndexOf('.');
    return dot >= 0 ? name.slice(dot).toLowerCase() : '';
};

// Preview of a picked file; the object URL lives only while it is shown
const FilePreview = ({ file }: { file: File }) => {
    const [url, setUrl] = useState('');
    useEffect(() => {
        const objectUrl = URL.createObjectURL(file);
        setUrl(objectUrl);
        return () => URL.revokeObjectURL(objectUrl);
    }, [file]);
    return url ? <img className="folder-image-preview__img" src={url} alt={file.name} /> : null;
};

/**
 * Several images (up to `max`): pick many at once, drop them, or paste them (Ctrl + V) while the box is focused / clicked.
 * Each image shows a preview with Remove and Replace.
 */
const InsideImagesUpload = ({ label, items, onChange, max, allowedExtensions, maxSizeMb, disabled }: InsideImagesUploadProps) => {
    const replaceInput = useRef<HTMLInputElement>(null);
    const [replacingId, setReplacingId] = useState<string | null>(null);
    const room = max - items.length;

    // Keeps the files that are allowed; says why the others were left out
    const accept = (files: File[]): File[] => {
        const ok: File[] = [];
        for (const file of files) {
            if (!allowedExtensions.includes(extensionOf(file.name))) {
                message.error(`${file.name}: only ${allowedExtensions.join(', ')} images are allowed`);
            } else if (file.size / 1024 / 1024 >= maxSizeMb) {
                message.error(`${file.name}: must not exceed ${maxSizeMb}MB`);
            } else {
                ok.push(file);
            }
        }
        return ok;
    };

    const add = (files: File[]) => {
        if (disabled) return;
        const valid = accept(files);
        if (valid.length === 0) return;
        if (valid.length > room) {
            message.warning(`Only ${max} images are allowed - ${valid.length - room} not added`);
        }
        const taken = valid.slice(0, Math.max(0, room));
        if (taken.length > 0) onChange([...items, ...taken.map(newImageItem)]);
    };

    // Ctrl + V into this box. The event stops here, so the other image fields on the form don't take the same paste
    const handlePaste = (event: ClipboardEvent<HTMLDivElement>) => {
        const images = Array.from(event.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'));
        if (images.length === 0) return;
        event.preventDefault();
        event.stopPropagation();
        add(images.map((image, i) => {
            const ext = image.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
            return new File([image], image.name || `pasted-image-${Date.now()}-${i}.${ext}`, { type: image.type });
        }));
    };

    const startReplace = (id: string) => {
        setReplacingId(id);
        replaceInput.current?.click();
    };

    const finishReplace = (fileList: FileList | null) => {
        const [file] = accept(Array.from(fileList ?? []));
        if (file && replacingId) {
            onChange(items.map((item) => (item.id === replacingId ? newImageItem(file) : item)));
        }
        setReplacingId(null);
        if (replaceInput.current) replaceInput.current.value = '';
    };

    return (
        <div className="inside-images" onPaste={handlePaste} tabIndex={0} aria-label={`${label}: click here and paste images`}>
            <label className="upload__label">{label} ({items.length}/{max})</label>

            {items.length > 0 && (
                <div className="inside-images__grid">
                    {items.map((item, index) => (
                        <div key={item.id} className="inside-images__item">
                            <div className="folder-image-preview__box">
                                {item.file
                                    ? <FilePreview file={item.file} />
                                    : <img className="folder-image-preview__img" src={item.savedUrl} alt={`${label} ${index + 1}`} />}
                                <button
                                    type="button"
                                    className="folder-image-preview__remove"
                                    onClick={() => onChange(items.filter((i) => i.id !== item.id))}
                                    aria-label={`Remove image ${index + 1}`}
                                    disabled={disabled}
                                >
                                    <CloseCircleFilled />
                                </button>
                            </div>
                            <button
                                type="button"
                                className="inside-images__replace"
                                onClick={() => startReplace(item.id)}
                                disabled={disabled}
                            >
                                <SwapOutlined /> Replace
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {room > 0 && (
                <Upload.Dragger
                    className="file-upload-section__upload"
                    multiple
                    accept={allowedExtensions.join(',')}
                    showUploadList={false}
                    disabled={disabled}
                    // Called once per file; the whole selection is handled on its first file
                    beforeUpload={(file, fileList) => {
                        if (file === fileList[0]) add(fileList as unknown as File[]);
                        return Upload.LIST_IGNORE;
                    }}
                >
                    <div className="file-upload-section__upload-content">
                        <div className="file-upload-section__upload-icon">
                            <img src={upload_Icon} alt="Upload" />
                            <div className="file-upload-section__upload-size">{maxSizeMb}MB</div>
                        </div>
                        <div className="file-upload-section__upload-text">
                            <div className="file-upload-section__upload-formats">JPG, PNG, WEBP - select up to {room} more</div>
                            <div className="file-upload-section__upload-formats">or click here and paste images (Ctrl + V)</div>
                        </div>
                    </div>
                </Upload.Dragger>
            )}

            <input
                ref={replaceInput}
                type="file"
                accept={allowedExtensions.join(',')}
                style={{ display: 'none' }}
                onChange={(e) => finishReplace(e.target.files)}
            />
        </div>
    );
};

export default InsideImagesUpload;
