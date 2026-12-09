import { useCallback, useEffect, useState } from 'react';
import type { UploadFile } from 'antd';
import { useToastMessages } from '../../components/ToastMessages/useToastMessages';
import superSalesAPI, { type AppSettingsResponse } from '../../services/LearningAPI';
import {
    APP_SETTINGS_FIELD_NAMES,
    toFormValues,
    toPayload,
    toReadonlyStats,
    validateAppSettingsField,
    type AppSettingsFormValues,
    type AppSettingsReadonlyStats,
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
    // Counts the server works out (shown, never sent)
    const [readonlyStats, setReadonlyStats] = useState<AppSettingsReadonlyStats>(() => toReadonlyStats());
    // The banner: the saved one (bannerUrl), a newly picked image, and whether the saved one was removed
    const [savedBannerUrl, setSavedBannerUrl] = useState('');
    const [bannerFileList, setBannerFileList] = useState<UploadFile[]>([]);
    const [bannerRemoved, setBannerRemoved] = useState(false);

    // Fills the form, the counts and the banner from what GET /AppSettings returned
    const applySettings = useCallback((data?: Partial<AppSettingsResponse> | null) => {
        const values = toFormValues(data);
        setFormValues(values);
        setSavedValues(values);
        setReadonlyStats(toReadonlyStats(data));
        setSavedBannerUrl(data?.bannerUrl || '');
        setBannerFileList([]);
        setBannerRemoved(false);
        setExists(Boolean(data) && (APP_SETTINGS_FIELD_NAMES.some((name) => values[name]) || Boolean(data?.bannerUrl)));
    }, []);

    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            try {
                const res = await superSalesAPI.getAppSettings();
                if (!cancelled) applySettings(res.data?.data);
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

    const bannerFile = bannerFileList[0]?.originFileObj as File | undefined;
    // The saved banner goes when it was removed and no other image was picked in its place
    const removeBanner = Boolean(savedBannerUrl) && bannerRemoved && !bannerFile;

    const hasChanges = Boolean(bannerFile) || removeBanner || APP_SETTINGS_FIELD_NAMES.some(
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
            const banner = { file: bannerFile, remove: removeBanner };
            if (exists) await superSalesAPI.updateAppSettings(payload, banner);
            else await superSalesAPI.createAppSettings(payload, banner);
            showSuccess('App settings saved successfully!');
            // Reloaded so the banner shows from its new bannerUrl and the counts are current
            try {
                const res = await superSalesAPI.getAppSettings();
                applySettings(res.data?.data);
            } catch {
                const saved = toFormValues(payload);
                setFormValues(saved);
                setSavedValues(saved);
                setExists(true);
            }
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
        readonlyStats,
        savedBannerUrl,
        bannerFileList,
        setBannerFileList,
        bannerRemoved,
        removeSavedBanner: () => setBannerRemoved(true),
        toastMessages,
        hideToast,
    };
};
