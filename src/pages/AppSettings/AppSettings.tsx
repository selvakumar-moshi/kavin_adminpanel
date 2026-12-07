import { ShareAltOutlined, ContactsOutlined, MessageOutlined } from '@ant-design/icons';
import type { ReactNode } from 'react';
import Button from '../../components/Button/Button';
import InputFields from '../../components/InputFields/InputFields';
import Loader from '../../components/Loader/Loader';
import PageTitle from '../../components/PageTitle';
import ToastMessages from '../../components/ToastMessages';
import { RichTextEditor } from '../../components/RichTextEditor';
import { useAppSettings } from './useAppSettings';
import { APP_SETTINGS_LINK_FIELDS, APP_SETTINGS_CONTACT_FIELDS, APP_SETTINGS_MESSAGE_FIELDS } from './Constant';

const AppSettings = () => {
    const {
        formValues,
        formErrors,
        isLoading,
        isSaving,
        hasChanges,
        handleInputChange,
        handleSave,
        toastMessages,
        hideToast,
    } = useAppSettings();

    const renderSection = (icon: ReactNode, title: string, description: string, fields: Parameters<typeof InputFields>[0]['fields'], richText = false) => (
        <section className="app-settings__card">
            <div className="app-settings__card-header">
                <h2 className="app-settings__card-title"><span className="app-settings__card-icon">{icon}</span>{title}</h2>
                <p className="app-settings__card-description">{description}</p>
            </div>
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
            )) : (
                <InputFields
                    fields={fields}
                    values={formValues}
                    errors={formErrors}
                    onChange={handleInputChange}
                    disabled={isSaving}
                />
            )}
        </section>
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
                    </div>
                    <div className="app-settings__column">
                        {renderSection(<ContactsOutlined />, 'Contact Information', 'How users reach support.', APP_SETTINGS_CONTACT_FIELDS)}
                        {renderSection(<MessageOutlined />, 'Info Messages', 'Short notices the app shows on its Login, Payment, Batch and Quiz screens.', APP_SETTINGS_MESSAGE_FIELDS, true)}
                    </div>
                </div>
            )}
        </div>
    );
};

export default AppSettings;
