import { useState } from 'react';

// What a saved record carries for this field
export interface ModulePushRecord {
    sendPush?: boolean | null;
}

/**
 * The Send Push field of a create / edit form, kept apart from the form's own values so any form can add it. Send Push starts ticked; when editing it follows the saved record (ticked if the record has none).
 */
export const useModulePush = () => {
    const [sendPush, setSendPush] = useState(true);

    // Call when the form opens: no record for Add, the record being edited for Edit
    const reset = (record?: ModulePushRecord | null) => {
        setSendPush(typeof record?.sendPush === 'boolean' ? record.sendPush : true);
    };

    // Edit: whether it differs from the record. Add: never a change by itself.
    const hasChanges = (record?: ModulePushRecord | null) =>
        Boolean(record) && sendPush !== (typeof record?.sendPush === 'boolean' ? record.sendPush : true);

    // Goes on every create / update
    const appendTo = (formData: FormData) => {
        formData.append('sendPush', String(sendPush));
    };

    const payload = { sendPush };

    return {
        sendPush,
        reset,
        hasChanges,
        appendTo,
        payload,
        // Spread into <ModulePushFields />
        fieldProps: {
            sendPush,
            onSendPushChange: setSendPush,
        },
    };
};

export type ModulePushState = ReturnType<typeof useModulePush>;
