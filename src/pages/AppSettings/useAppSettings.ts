import { useEffect, useState } from 'react';
import { useToastMessages } from '../../components/ToastMessages/useToastMessages';
import superSalesAPI from '../../services/LearningAPI';
import {
    APP_SETTINGS_FIELD_NAMES,
    toFormValues,
    toPayload,
    validateAppSettingsField,
    type AppSettingsFormValues,
} from './Constant';

export const useAppSettings = () => {
    const { messages: toastMessages, showSuccess, showError, hideToast } = useToastMessages();

    const [formValues, setFormValues] = useState<AppSettingsFormValues>(() => toFormValues());
    // What is saved on the server: the form is "changed" when it differs from this
    const [savedValues, setSavedValues] = useState<AppSettingsFormValues>(() => toFormValues());
    const [formErrors, setFormErrors] = useState<Record<string, string>>({});
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    // Nothing is stored until the first save, which creates the settings; later saves update them
    const [exists, setExists] = useState(false);

    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            try {
                const res = await superSalesAPI.getAppSettings();
                if (cancelled) return;
                const values = toFormValues(res.data?.data);
                setFormValues(values);
                setSavedValues(values);
                setExists(APP_SETTINGS_FIELD_NAMES.some((name) => values[name]));
            } catch (error: any) {
                if (!cancelled) showError(error?.response?.data?.message || error?.message || 'Failed to load app settings');
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        };
        load();
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleInputChange = (name: string, value: string) => {
        setFormValues((prev) => ({ ...prev, [name]: value }));
        const error = validateAppSettingsField(name, value);
        setFormErrors((prev) => {
            const next = { ...prev };
            if (error) next[name] = error;
            else delete next[name];
            return next;
        });
    };

    const hasChanges = APP_SETTINGS_FIELD_NAMES.some(
        (name) => (formValues[name] || '').trim() !== (savedValues[name] || '').trim()
    );

    const handleSave = async () => {
        const errors: Record<string, string> = {};
        APP_SETTINGS_FIELD_NAMES.forEach((name) => {
            const error = validateAppSettingsField(name, formValues[name]);
            if (error) errors[name] = error;
        });
        setFormErrors(errors);
        if (Object.keys(errors).length > 0) return;

        setIsSaving(true);
        try {
            const payload = toPayload(formValues);
            if (exists) await superSalesAPI.updateAppSettings(payload);
            else await superSalesAPI.createAppSettings(payload);
            const saved = toFormValues(payload);
            setFormValues(saved);
            setSavedValues(saved);
            setExists(true);
            showSuccess('App settings saved successfully!');
        } catch (error: any) {
            showError(error?.response?.data?.message || error?.message || 'Failed to save app settings');
        } finally {
            setIsSaving(false);
        }
    };

    return {
        formValues,
        formErrors,
        isLoading,
        isSaving,
        hasChanges,
        handleInputChange,
        handleSave,
        toastMessages,
        hideToast,
    };
};
