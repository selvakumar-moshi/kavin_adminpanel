import { CheckCircleOutlined, ExclamationCircleOutlined } from '@ant-design/icons';

interface PublishChecklistProps {
    // missingForPublish of the draft, as the server listed it
    items: string[];
}

// Edit form of a Draft: what still has to be done before it can be published (or that it is ready)
const PublishChecklist = ({ items }: PublishChecklistProps) => (
    <div className={`quiz-publish-checklist ${items.length === 0 ? 'quiz-publish-checklist--ready' : ''}`} data-testid="quiz-publish-checklist">
        {items.length === 0 ? (
            <div className="quiz-publish-checklist__title">
                <CheckCircleOutlined /> Ready to publish
            </div>
        ) : (
            <>
                <div className="quiz-publish-checklist__title">
                    <ExclamationCircleOutlined /> Complete these before publishing
                </div>
                <ul className="quiz-publish-checklist__list">
                    {items.map((item) => (
                        <li key={item}>{item}</li>
                    ))}
                </ul>
            </>
        )}
    </div>
);

export default PublishChecklist;
