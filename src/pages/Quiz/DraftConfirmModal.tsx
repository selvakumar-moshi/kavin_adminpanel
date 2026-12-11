import { Button } from 'antd';
import PopupModal from '../../components/PopupModal/PopupModal';
import type { QuizConfirmAction, QuizConfirmButton } from './useQuestionDetailHooks';

interface DraftConfirmModalProps {
    open: boolean;
    title: string;
    message: string;
    buttons: QuizConfirmButton[];
    // What the close (X) button does
    closeAction: QuizConfirmAction;
    onAction: (action: QuizConfirmAction) => void;
}

// The questions of the draft flow on the Add / Edit Quiz form: save as draft on Cancel, saving a published quiz
// (it gets unpublished), and restoring a copy kept in the browser. Some need three answers, so it draws its own buttons.
const DraftConfirmModal = ({ open, title, message, buttons, closeAction, onAction }: DraftConfirmModalProps) => (
    <PopupModal
        open={open}
        onClose={() => onAction(closeAction)}
        onSubmit={() => onAction(closeAction)}
        title={title}
        subtitle=""
        showFooter={false}
        contentHeight="auto"
        minHeight={100}
    >
        <div className="popup-modal__content-content-text" data-testid="quiz-draft-confirm">
            {message}
        </div>
        <div className="popup-modal__footer">
            <div className="popup-modal__buttons">
                {buttons.map((button) => (
                    <Button
                        key={button.label}
                        type={button.primary ? 'primary' : 'default'}
                        onClick={() => onAction(button.action)}
                        className={`popup-modal__button popup-modal__button--${button.primary ? 'primary' : 'secondary'}`}
                        data-testid={`quiz-confirm-${button.label}`}
                    >
                        {button.label}
                    </Button>
                ))}
            </div>
        </div>
    </PopupModal>
);

export default DraftConfirmModal;
