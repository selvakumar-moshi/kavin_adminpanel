import { ShareAltOutlined, ContactsOutlined, MessageOutlined, BarChartOutlined, WalletOutlined } from '@ant-design/icons';
import type { ReactNode } from 'react';
import Button from '../../components/Button/Button';
import InputFields from '../../components/InputFields/InputFields';
import Loader from '../../components/Loader/Loader';
import PageTitle from '../../components/PageTitle';
import ToastMessages from '../../components/ToastMessages';
import { RichTextEditor } from '../../components/RichTextEditor';
import { useAppSettings } from './useAppSettings';
import ImageUploadField from '../../components/ImageUploadField';
import TotalPassedList from './TotalPassedList';
import { APP_SETTINGS_LINK_FIELDS, APP_SETTINGS_CONTACT_FIELDS, APP_SETTINGS_GPAY_FIELDS, APP_SETTINGS_MESSAGE_FIELDS, APP_SETTINGS_READONLY_STATS } from './Constant';

const AppSettings = () => {
    const {
        formValues,
        formErrors,
        isLoading,
        isSaving,
        hasChanges,
        handleInputChange,
        handleSave,
        readonlyStats,
        savedBannerUrl,
        bannerFileList,
        setBannerFileList,
        bannerRemoved,
        removeSavedBanner,
        passedRows,
        passedErrors,
        addPassedRow,
        removePassedRow,
        changePassedRow,
        toastMessages,
        hideToast,
    } = useAppSettings();

    const renderSection = (icon: ReactNode, title: string, description: string, fields: Parameters<typeof InputFields>[0]['fields'], richText = false, before?: ReactNode, after?: ReactNode) => (
        <section className="app-settings__card">
            <div className="app-settings__card-header">
                <h2 className="app-settings__card-title"><span className="app-settings__card-icon">{icon}</span>{title}</h2>
                <p className="app-settings__card-description">{description}</p>
            </div>
            {before}
            {/* The info messages are rich text (bold / lists / links / ...), saved as HTML */}
            {richText ? fields.map((field) => (
                <RichTextEditor
                    key={field.name}
                    name={field.name}
                    label={field.label}
                    placeholder={field.placeholder || ''}
                    value={formValues[field.name] || ''}
                    error={formErrors[field.name]}
                    onChange={(value) => handleInputChange(field.name, value)}
                    disabled={isSaving}
                />
            )) : fields.length > 0 && (
                <InputFields
                    fields={fields}
                    values={formValues}
                    errors={formErrors}
                    onChange={handleInputChange}
                    disabled={isSaving}
                />
            )}
            {after}
        </section>
    );

    // Read-only counts from the server, as tiles above the editable Total Passed
    const readonlyStatTiles = (
        <div className="app-settings__stats">
            {APP_SETTINGS_READONLY_STATS.map((stat) => (
                <div key={stat.key} className="app-settings__stat" data-testid={`app-stat-${stat.key}`}>
                    <span className="app-settings__stat-value">
                        {stat.key === 'averageRating' ? readonlyStats[stat.key].toFixed(1) : readonlyStats[stat.key].toLocaleString()}
                    </span>
                    <span className="app-settings__stat-label">{stat.label}</span>
                    {'note' in stat && <span className="app-settings__stat-note">{stat.note}</span>}
                </div>
            ))}
        </div>
    );

    const highlightsContent = (
        <>
            {readonlyStatTiles}
            <TotalPassedList
                rows={passedRows}
                errors={passedErrors}
                disabled={isSaving}
                onAdd={addPassedRow}
                onRemove={removePassedRow}
                onChange={changePassedRow}
            />
        </>
    );

    const bannerUpload = (
        <ImageUploadField
            label="Banner Image"
            savedUrl={savedBannerUrl}
            savedRemoved={bannerRemoved}
            onRemoveSaved={removeSavedBanner}
            fileList={bannerFileList}
            onFileChange={setBannerFileList}
            disabled={isSaving}
        />
    );

    return (
        <div className="app-settings">
            <ToastMessages messages={toastMessages} onMessageClose={hideToast} />

            <div className="report_main">
                <PageTitle title="App Settings" />
                <Button
                    variant="primary"
                    className="page-title__button"
                    onClick={handleSave}
                    loading={isSaving}
                    disabled={isLoading || isSaving || !hasChanges}
                >
                    Save
                </Button>
            </div>

            {isLoading ? (
                <Loader size="large" spinning={true} fullScreen={false} />
            ) : (
                <div className="app-settings__body">
                    {/* Left: the social links. Right: the contact details with the info messages under them */}
                    <div className="app-settings__column">
                        {renderSection(<ShareAltOutlined />, 'Social Media Links', 'Links the app shows for your channels and communities.', APP_SETTINGS_LINK_FIELDS)}
                        {renderSection(<BarChartOutlined />, 'App Highlights', 'Counts shown in the app and its home banner.', [], false, highlightsContent, bannerUpload)}
                    </div>
                    <div className="app-settings__column">
                        {renderSection(<ContactsOutlined />, 'Contact Information', 'How users reach support.', APP_SETTINGS_CONTACT_FIELDS)}
                        {renderSection(<WalletOutlined />, 'Google Payment', 'The Google Pay account the app shows for payments.', APP_SETTINGS_GPAY_FIELDS)}
                        {renderSection(<MessageOutlined />, 'Info Messages', 'Short notices the app shows on its Login, Payment, Batch and Quiz screens.', APP_SETTINGS_MESSAGE_FIELDS, true)}
                    </div>
                </div>
            )}
        </div>
    );
};

export default AppSettings;
