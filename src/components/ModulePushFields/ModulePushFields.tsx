import Checkbox from '../Checkbox/Checkbox';

export interface ModulePushFieldsProps {
    sendPush: boolean;
    onSendPushChange: (checked: boolean) => void;
    disabled?: boolean;
}

// The Send Push Notification box of the create / edit forms
const ModulePushFields = ({ sendPush, onSendPushChange, disabled }: ModulePushFieldsProps) => (
    <div className="module-push-fields">
        <div className="module-push-fields__push">
            <Checkbox
                label="Send Push Notification"
                checked={sendPush}
                onChange={onSendPushChange}
                disabled={disabled}
                data-testid="send-push"
            />
        </div>
    </div>
);

export default ModulePushFields;
