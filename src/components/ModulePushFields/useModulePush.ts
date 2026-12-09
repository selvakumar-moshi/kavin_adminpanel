import { useState } from 'react';

// What a saved record carries for these two fields
export interface ModulePushRecord {
    moduleName?: string | null;
    sendPush?: boolean | null;
}

/**
 * The Module (picked by name) and Send Push fields of a create / edit form, kept apart from the form's own values so any
 * form can add them. Send Push starts ticked; when editing it follows the saved record (ticked if the record has none).
 */
export const useModulePush = () => {
    const [moduleName, setModuleName] = useState('');
    const [sendPush, setSendPush] = useState(true);

    // Call when the form opens: no record for Add, the record being edited for Edit
    const reset = (record?: ModulePushRecord | null) => {
        setModuleName(record?.moduleName || '');
        setSendPush(typeof record?.sendPush === 'boolean' ? record.sendPush : true);
    };

    // Edit: whether either field differs from the record. Add: whether a module was picked (Send Push is ticked anyway).
    const hasChanges = (record?: ModulePushRecord | null) => record
        ? moduleName !== (record.moduleName || '') || sendPush !== (typeof record.sendPush === 'boolean' ? record.sendPush : true)
        : Boolean(moduleName);

    // Both go on every create / update; an unpicked module goes as an empty string
    const appendTo = (formData: FormData) => {
        formData.append('moduleName', moduleName);
        formData.append('sendPush', String(sendPush));
    };

    const payload = { moduleName, sendPush };

    return {
        moduleName,
        sendPush,
        reset,
        hasChanges,
        appendTo,
        payload,
        // Spread into <ModulePushFields />
        fieldProps: {
            moduleName,
            sendPush,
            onModuleNameChange: setModuleName,
            onSendPushChange: setSendPush,
        },
    };
};

export type ModulePushState = ReturnType<typeof useModulePush>;
