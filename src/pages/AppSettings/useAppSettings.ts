import { useCallback, useEffect, useState } from 'react';
import { useToastMessages } from '../../components/ToastMessages/useToastMessages';
import superSalesAPI, { type AppSettingsResponse } from '../../services/LearningAPI';
import {
    APP_SETTINGS_FIELD_NAMES,
    newPassedRow,
    newBannerItem,
    toBannerUrls,
    type BannerItem,
    passedRowsSignature,
    sanitizeMark,
    toPassedRows,
    validatePassedRows,
    type PassedStudentRow,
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
    // The banners: the list shown (saved ones and newly picked images), and the saved URLs it started from
    const [banners, setBanners] = useState<BannerItem[]>([]);
    const [savedBannerUrls, setSavedBannerUrls] = useState<string[]>([]);
    // Total Passed: any number of name + mark rows, and what is saved for them
    const [passedRows, setPassedRows] = useState<PassedStudentRow[]>(() => [newPassedRow()]);
    const [savedPassedSignature, setSavedPassedSignature] = useState(() => passedRowsSignature([]));
    const [passedErrors, setPassedErrors] = useState<Record<string, { name?: string; mark?: string }>>({});

    // Fills the form, the counts and the banner from what GET /AppSettings returned
    const applySettings = useCallback((data?: Partial<AppSettingsResponse> | null) => {
        const values = toFormValues(data);
        setFormValues(values);
        setSavedValues(values);
        setReadonlyStats(toReadonlyStats(data));
        const bannerUrls = toBannerUrls(data?.bannerUrl);
        setSavedBannerUrls(bannerUrls);
        setBanners(bannerUrls.map((url) => newBannerItem({ savedUrl: url })));
        const rows = toPassedRows(data);
        // An empty list starts with one blank row to fill in
        setPassedRows(rows.length ? rows : [newPassedRow()]);
        setSavedPassedSignature(passedRowsSignature(rows));
        setPassedErrors({});
        setExists(Boolean(data) && (APP_SETTINGS_FIELD_NAMES.some((name) => values[name]) || bannerUrls.length > 0 || rows.length > 0));
    }, []);

    const addPassedRow = () => setPassedRows((prev) => [...prev, newPassedRow()]);

    const removePassedRow = (key: string) => {
        setPassedRows((prev) => {
            const next = prev.filter((row) => row.key !== key);
            return next.length ? next : [newPassedRow()];
        });
        setPassedErrors((prev) => {
            const next = { ...prev };
            delete next[key];
            return next;
        });
    };

    const changePassedRow = (key: string, field: 'name' | 'mark', value: string) => {
        const nextValue = field === 'mark' ? sanitizeMark(value) : value;
        setPassedRows((prev) => prev.map((row) => (row.key === key ? { ...row, [field]: nextValue } : row)));
        // A fixed field clears its error; the rest are checked again on save
        setPassedErrors((prev) => {
            if (!prev[key]?.[field]) return prev;
            const rowErrors = { ...prev[key] };
            delete rowErrors[field];
            const next = { ...prev, [key]: rowErrors };
            if (!rowErrors.name && !rowErrors.mark) delete next[key];
            return next;
        });
    };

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

    // Saved banners still in the list (in their order), and the new images to upload after them
    const keptBannerUrls = banners.filter((b) => b.savedUrl).map((b) => b.savedUrl as string);
    const newBannerFiles = banners.filter((b) => b.file).map((b) => b.file as File);
    const bannersChanged = keptBannerUrls.join('\n') !== savedBannerUrls.join('\n');

    // The settings themselves (sent by POST / PUT /AppSettings, including which saved banners stay); new images are uploaded on their own
    const settingsChanged = bannersChanged || passedRowsSignature(passedRows) !== savedPassedSignature || APP_SETTINGS_FIELD_NAMES.some(
        (name) => (formValues[name] || '').trim() !== (savedValues[name] || '').trim()
    );
    const hasChanges = newBannerFiles.length > 0 || settingsChanged;

    const handleSave = async () => {
        const errors: Record<string, string> = {};
        APP_SETTINGS_FIELD_NAMES.forEach((name) => {
            const error = validateAppSettingsField(name, formValues[name]);
            if (error) errors[name] = error;
        });
        setFormErrors(errors);
        const rowErrors = validatePassedRows(passedRows);
        setPassedErrors(rowErrors);
        if (Object.keys(errors).length > 0 || Object.keys(rowErrors).length > 0) return;

        setIsSaving(true);
        try {
            // 1. The settings: POST the first time (creates them), PUT afterwards. bannerUrl lists the saved banners to keep.
            const payload = toPayload(formValues, passedRows, keptBannerUrls, readonlyStats);
            if (!exists) await superSalesAPI.createAppSettings(payload);
            else if (settingsChanged) await superSalesAPI.updateAppSettings(payload);

            // 2. Newly picked banner images go to POST /AppSettings/banner (all in one request), once the settings exist
            if (newBannerFiles.length) {
                try {
                    await superSalesAPI.uploadAppSettingsBanners(newBannerFiles);
                } catch (error: any) {
                    showError(error?.response?.data?.message || error?.message || 'Settings saved, but the banner images failed to upload');
                    // The settings did save: reload them, keeping the picked images so the upload can be tried again
                    try {
                        const res = await superSalesAPI.getAppSettings();
                        const picked = banners.filter((b) => b.file);
                        applySettings(res.data?.data);
                        setBanners((current) => [...current, ...picked]);
                    } catch {
                        setExists(true);
                    }
                    return;
                }
            }
            showSuccess('App settings saved successfully!');
            // Reloaded so the banner shows from its new bannerUrl and the counts are current
            try {
                const res = await superSalesAPI.getAppSettings();
                applySettings(res.data?.data);
            } catch {
                const saved = toFormValues(payload);
                setFormValues(saved);
                setSavedValues(saved);
                setSavedPassedSignature(passedRowsSignature(passedRows));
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
        banners,
        setBanners,
        showError,
        passedRows,
        passedErrors,
        addPassedRow,
        removePassedRow,
        changePassedRow,
        toastMessages,
        hideToast,
    };
};
