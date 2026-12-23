import { useRef } from 'react';
import { Image, Tag } from 'antd';
import { CloseCircleFilled, PlusOutlined } from '@ant-design/icons';
import { BANNER_IMAGE_EXTENSIONS, BANNER_IMAGE_MAX_SIZE_MB, MAX_BANNERS, type BannerItem, newBannerItem } from './Constant';
import { useImagePaste } from '../../utils/useImagePaste';

interface BannerImagesListProps {
    items: BannerItem[];
    onChange: (items: BannerItem[]) => void;
    onError: (message: string) => void;
    disabled?: boolean;
}

// Home-screen banners: "+ Add" picks one or more images (added at the end), each banner shows as a thumbnail that opens a
// larger preview on click, and the red cross removes it. Copied images can also be pasted (Ctrl + V). Nothing is uploaded or deleted until Save
const BannerImagesList = ({ items, onChange, onError, disabled }: BannerImagesListProps) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const full = items.length >= MAX_BANNERS;

    const addFiles = (files: File[]) => {
        if (files.length === 0) return;

        const accepted: BannerItem[] = [];
        for (const file of files) {
            const extension = `.${file.name.split('.').pop()?.toLowerCase() ?? ''}`;
            if (!BANNER_IMAGE_EXTENSIONS.includes(extension)) {
                onError(`${file.name}: only JPG, PNG or WEBP images are allowed`);
                continue;
            }
            if (file.size > BANNER_IMAGE_MAX_SIZE_MB * 1024 * 1024) {
                onError(`${file.name}: the image must not exceed ${BANNER_IMAGE_MAX_SIZE_MB} MB`);
                continue;
            }
            if (items.length + accepted.length >= MAX_BANNERS) {
                onError(`You can add at most ${MAX_BANNERS} banners`);
                break;
            }
            accepted.push(newBannerItem({ file }));
        }
        if (accepted.length) onChange([...items, ...accepted]);
    };

    // Also takes the paste when all the slots are used, so that the "at most" message is shown
    const pasteRef = useImagePaste<HTMLDivElement>(true, !disabled, addFiles);

    const remove = (key: string) => {
        const item = items.find((i) => i.key === key);
        if (item?.file && item.previewUrl) URL.revokeObjectURL(item.previewUrl);
        onChange(items.filter((i) => i.key !== key));
    };

    return (
        <div ref={pasteRef} className="app-settings__banners" data-testid="banner-images-list">
            <div className="app-settings__passed-header">
                <span className="app-settings__passed-title">
                    Banner Images
                    <span className="app-settings__passed-count">({items.length}/{MAX_BANNERS})</span>
                </span>
                <button
                    type="button"
                    className="app-settings__passed-add"
                    onClick={() => inputRef.current?.click()}
                    disabled={disabled || full}
                    title={full ? `At most ${MAX_BANNERS} banners` : undefined}
                >
                    <PlusOutlined /> Add
                </button>
                <input
                    ref={inputRef}
                    type="file"
                    accept={BANNER_IMAGE_EXTENSIONS.join(',')}
                    multiple
                    hidden
                    onChange={(e) => {
                        const files = Array.from(e.target.files ?? []);
                        e.target.value = ''; // so the same files can be picked again
                        addFiles(files);
                    }}
                />
            </div>

            {!full && (
                <div className="app-settings__banners-hint">
                    Add several at once: hold Ctrl or Shift while selecting the files, or copy the images and paste them on this page (Ctrl + V). JPG, PNG or WEBP, up to {BANNER_IMAGE_MAX_SIZE_MB} MB each.
                </div>
            )}
            {items.length > 0 && (
                <Image.PreviewGroup>
                    <div className="app-settings__banners-grid">
                        {items.map((item, index) => (
                            <div key={item.key} className="folder-image-preview__box app-settings__banner">
                                <Image
                                    src={item.previewUrl || item.savedUrl}
                                    alt={`Banner ${index + 1}`}
                                    className="folder-image-preview__img"
                                    preview={{ mask: 'View' }}
                                />
                                <span className="app-settings__banner-index">{index + 1}</span>
                                {item.file && <Tag color="orange" className="app-settings__banner-new">New</Tag>}
                                <button
                                    type="button"
                                    className="folder-image-preview__remove"
                                    onClick={() => remove(item.key)}
                                    aria-label={`Remove banner ${index + 1}`}
                                    disabled={disabled}
                                >
                                    <CloseCircleFilled />
                                </button>
                            </div>
                        ))}
                    </div>
                </Image.PreviewGroup>
            )}
        </div>
    );
};

export default BannerImagesList;
