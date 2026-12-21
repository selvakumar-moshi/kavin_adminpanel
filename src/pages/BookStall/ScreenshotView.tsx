import { useState } from 'react';
import { Image } from 'antd';

// A "View" link for a payment screenshot. Clicking it opens the same in-page image preview the user page uses
// (zoom / rotate / close, no new tab); the image itself is not shown in the row
const ScreenshotView = ({ url }: { url?: string | null }) => {
    const [open, setOpen] = useState(false);
    if (!url) return <>-</>;
    return (
        <>
            <button type="button" className="book-stall__view-link" onClick={() => setOpen(true)}>
                View
            </button>
            <Image
                src={url}
                alt="Payment screenshot"
                style={{ display: 'none' }}
                preview={{ visible: open, src: url, onVisibleChange: (visible) => setOpen(visible) }}
            />
        </>
    );
};

export default ScreenshotView;
