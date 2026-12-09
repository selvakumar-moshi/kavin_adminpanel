import DropdownField from '../DropdownField/DropdownField';
import Checkbox from '../Checkbox/Checkbox';
import { APP_MODULE_OPTIONS } from '../../utils/appModules';

export interface ModulePushFieldsProps {
    moduleName: string;
    sendPush: boolean;
    onModuleNameChange: (value: string) => void;
    onSendPushChange: (checked: boolean) => void;
    disabled?: boolean;
}

// The Module dropdown (by name, from the fixed list) and the Send Push Notification box, for the create / edit forms
const ModulePushFields = ({ moduleName, sendPush, onModuleNameChange, onSendPushChange, disabled }: ModulePushFieldsProps) => (
    <div className="module-push-fields">
        <DropdownField
            fields={[{
                name: 'moduleName',
                label: 'Module',
                placeholder: 'Select module',
                options: APP_MODULE_OPTIONS,
                disabled,
            }]}
            values={{ moduleName }}
            onChange={(_, value) => onModuleNameChange(Array.isArray(value) ? value[0] || '' : value || '')}
        />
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
