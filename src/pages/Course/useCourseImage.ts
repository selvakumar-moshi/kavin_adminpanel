import { useState } from 'react';
import type { UploadFile } from 'antd';
import type { CourseImageProps } from './CourseFormFields';

// The course picture in the Add / Edit form: a newly picked image, and whether the saved one (savedUrl) was removed
export const useCourseImage = (savedUrl?: string | null) => {
    const [fileList, setFileList] = useState<UploadFile[]>([]);
    const [savedRemoved, setSavedRemoved] = useState(false);

    const file = fileList[0]?.originFileObj as File | undefined;
    // The saved picture goes when it was removed and no other image was picked in its place
    const removeImage = Boolean(savedUrl) && savedRemoved && !file;

    const reset = () => {
        setFileList([]);
        setSavedRemoved(false);
    };

    const props: CourseImageProps = {
        savedUrl,
        savedRemoved,
        onRemoveSaved: () => setSavedRemoved(true),
        fileList,
        onFileChange: setFileList,
    };

    return { file, removeImage, changed: Boolean(file) || removeImage, reset, props };
};
