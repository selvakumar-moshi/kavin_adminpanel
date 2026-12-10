import { useCallback, useEffect, useState } from 'react';
import type { UploadFile } from 'antd';
import { useToastMessages } from '../../components/ToastMessages/useToastMessages';
import superSalesAPI, { type AppSettingsResponse } from '../../services/LearningAPI';
import {
    APP_SETTINGS_FIELD_NAMES,
    newPassedRow,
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
    // The banner: the saved one (bannerUrl), a newly picked image, and whether the saved one was removed
    const [savedBannerUrl, setSavedBannerUrl] = useState('');
    const [bannerFileList, setBannerFileList] = useState<UploadFile[]>([]);
    const [bannerRemoved, setBannerRemoved] = useState(false);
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
        setSavedBannerUrl(data?.bannerUrl || '');
        setBannerFileList([]);
        setBannerRemoved(false);
        const rows = toPassedRows(data);
        // An empty list starts with one blank row to fill in
        setPassedRows(rows.length ? rows : [newPassedRow()]);
        setSavedPassedSignature(passedRowsSignature(rows));
        setPassedErrors({});
        setExists(Boolean(data) && (APP_SETTINGS_FIELD_NAMES.some((name) => values[name]) || Boolean(data?.bannerUrl) || rows.length > 0));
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

    const bannerFile = bannerFileList[0]?.originFileObj as File | undefined;
    // The saved banner goes when it was removed and no other image was picked in its place
    const removeBanner = Boolean(savedBannerUrl) && bannerRemoved && !bannerFile;

    // The settings themselves (sent by POST / PUT /AppSettings); a new banner image is uploaded on its own
    const settingsChanged = removeBanner || passedRowsSignature(passedRows) !== savedPassedSignature || APP_SETTINGS_FIELD_NAMES.some(
        (name) => (formValues[name] || '').trim() !== (savedValues[name] || '').trim()
    );
    const hasChanges = Boolean(bannerFile) || settingsChanged;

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
            // 1. The settings: POST the first time (creates them), PUT afterwards. bannerUrl '' removes the saved banner.
            const payload = toPayload(formValues, passedRows, removeBanner ? '' : savedBannerUrl, readonlyStats);
            if (!exists) await superSalesAPI.createAppSettings(payload);
            else if (settingsChanged) await superSalesAPI.updateAppSettings(payload);

            // 2. A newly picked banner image goes to POST /AppSettings/banner, once the settings exist
            if (bannerFile) {
                try {
                    await superSalesAPI.uploadAppSettingsBanner(bannerFile);
                } catch (error: any) {
                    showError(error?.response?.data?.message || error?.message || 'Settings saved, but the banner image failed to upload');
                    // The settings did save: reload them, keeping the picked image so the upload can be tried again
                    try {
                        const res = await superSalesAPI.getAppSettings();
                        const pickedBanner = bannerFileList;
                        applySettings(res.data?.data);
                        setBannerFileList(pickedBanner);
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
        savedBannerUrl,
        bannerFileList,
        setBannerFileList,
        bannerRemoved,
        removeSavedBanner: () => setBannerRemoved(true),
        passedRows,
        passedErrors,
        addPassedRow,
        removePassedRow,
        changePassedRow,
        toastMessages,
        hideToast,
    };
};
