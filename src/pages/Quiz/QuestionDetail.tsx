import { useState } from 'react';
import NegativeMarkModal from './NegativeMarkModal';
import Button from '../../components/Button/Button';
import InputFields from '../../components/InputFields/InputFields';
import { RichTextEditor } from '../../components/RichTextEditor';
import Loader from '../../components/Loader/Loader';
import ToastMessages from '../../components/ToastMessages';
import Breadcrumbs from '../../components/Breadcrumb/Breadcrumbs';
import PageTitle from '../../components/PageTitle';
import QuestionsEditor from './QuestionsEditor';
import QuizDocumentUpload from './QuizDocumentUpload';
import SavingOverlay from '../../components/SavingOverlay/SavingOverlay';
import CompetitiveQuizFields from './competitive/CompetitiveQuizFields';
import PreviousYearQuizFields from './previousYear/PreviousYearQuizFields';
import { useQuestionDetailManagement } from './useQuestionDetailHooks';
import { ModulePushFields } from '../../components/ModulePushFields';
import DraftConfirmModal from './DraftConfirmModal';
import PublishChecklist from './PublishChecklist';
import { useFolderSelector } from './previousYear/useFolderSelectorHooks';
import { QUIZ_TITLE_FIELD, QUIZ_ATTEMPT_FIELD, QUIZ_DESCRIPTION_FIELD, getQuizPageTitle } from './Constant';

// Add / Edit Quiz page. The title, questions editor and Word import are the same for every quiz; the fields on the
// left that differ per quiz type live in ./competitive and ./previousYear.
const QuestionDetail = () => {
    const {
        isEditMode,
        quizDetail,
        coursesArray,
        batchesArray,
        batchesLoading,
        loading,
        isSaving,
        title,
        description,
        setDescription,
        courseId,
        batchId,
        quizToView,
        isQuizToViewFixed,
        isCourseLess,
        quizAttempt,
        quizAttemptError,
        handleQuizAttemptChange,
        negativeMark,
        wrongAnswersPerDeduction,
        markPerQuestion,
        setNegativeMark,
        setWrongAnswersPerDeduction,
        batchError,
        quizType,
        isFolderQuiz,
        courseBatchRequired,
        modulePushFieldProps,
        items,
        questionCount,
        titleError,
        courseError,
        quizToViewError,
        questionErrors,
        passageErrors,
        applyMarkToAll,
        quizFileList,
        isImporting,
        importWarnings,
        importSkipped,
        importTotalFound,
        handleQuizFileChange,
        documentRemoval,
        handleTitleChange,
        handleCourseChange,
        handleBatchChange,
        handleQuizToViewChange,
        addQuestionAfter,
        addPassage,
        addQuestionAtEnd,
        handlePassageChange,
        addSectionAfter,
        removeItem,
        handleQuestionFieldChange,
        handleMarkChange,
        handleApplyMarkToAllChange,
        handleSectionFieldChange,
        handleImageChange,
        handleImageRemove,
        applySmartOptionsPaste,
        handleSubmit,
        requestCancel,
        confirmDialog,
        missingForPublish,
        toastMessages,
        hideToast,
    } = useQuestionDetailManagement();

    const [isNegativeMarkOpen, setIsNegativeMarkOpen] = useState(false);

    // Previous Year, Syllabus Wise and School Book quizzes: Folder / Sub Folder / Nested Sub Folder replace Quiz To View,
    // Course and Batch (pre-filled when editing)
    const { getFolderFields, getDraftFolderFields, ...folderSelector } = useFolderSelector({
        enabled: isFolderQuiz,
        initial: isEditMode && isFolderQuiz && quizDetail
            ? { folderId: quizDetail.folderId, subFolderId: quizDetail.subFolderId }
            : undefined,
    });

    // Cancel / breadcrumb: a new quiz with something entered asks to keep it as a draft. The folder chosen so far goes
    // with the draft as it is (unlike Create, nothing has to be complete).
    const handleCancelClick = () => {
        requestCancel({ extraFields: isFolderQuiz ? getDraftFolderFields() : undefined });
    };

    // Each quiz type adds its own fields to the request
    const handleUpdateOrCreate = () => {
        if (isFolderQuiz) {
            const fields = getFolderFields();
            if (fields) handleSubmit(fields);
        } else {
            handleSubmit();
        }
    };

    // "Add Competitive Quiz" / "Edit School Quiz" / ... — used for the breadcrumb and the page title
    const pageTitle = getQuizPageTitle(isEditMode, quizType);

    const courseOptions = coursesArray.map((course) => ({ value: course.id, label: course.courseName }));
    const batchOptions = batchesArray.map((batch) => ({ value: batch.id, label: batch.title }));

    if (isEditMode && loading && !quizDetail) {
        return <Loader size="large" />;
    }

    return (
        <div className="question-detail-container">
            <ToastMessages messages={toastMessages} onMessageClose={hideToast} />
            <SavingOverlay />
            <DraftConfirmModal {...confirmDialog} />

            <Breadcrumbs
                items={[
                    { label: 'Quiz', path: '/quiz' },
                    { label: pageTitle, path: '/quiz' },
                ]}
                onNavigate={() => handleCancelClick()}
            />

            <div className="report_main">
                <PageTitle title={pageTitle} />
            </div>

            {missingForPublish && <PublishChecklist items={missingForPublish} />}

            <div className="question-detail-body">
                <div className="question-detail-form">
                    <InputFields
                        fields={QUIZ_TITLE_FIELD}
                        values={{ title }}
                        errors={titleError ? { title: titleError } : {}}
                        onChange={handleTitleChange}
                        disabled={isSaving}
                    />

                    <RichTextEditor
                        {...QUIZ_DESCRIPTION_FIELD}
                        value={description}
                        onChange={setDescription}
                        disabled={isSaving}
                    />

                    <InputFields
                        fields={QUIZ_ATTEMPT_FIELD}
                        values={{ quizAttempt }}
                        errors={quizAttemptError ? { quizAttempt: quizAttemptError } : {}}
                        onChange={handleQuizAttemptChange}
                        disabled={isSaving}
                    />

                    {isFolderQuiz ? (
                        <PreviousYearQuizFields
                            {...folderSelector}
                            // The folder and sub folders can be changed when editing too
                            disabled={isSaving}
                            onFolderChange={folderSelector.handleFolderChange}
                            onLevelChange={folderSelector.handleLevelChange}
                        />
                    ) : (
                        <CompetitiveQuizFields
                            disabled={isSaving}
                            quizToView={quizToView}
                            hideQuizToView={isQuizToViewFixed}
                            quizToViewError={quizToViewError}
                            onQuizToViewChange={handleQuizToViewChange}
                            showCourseBatch={!isCourseLess}
                            courseBatchRequired={courseBatchRequired}
                            courseId={courseId}
                            courseError={courseError}
                            batchError={batchError}
                            courseOptions={courseOptions}
                            onCourseChange={handleCourseChange}
                            batchId={batchId}
                            batchOptions={batchOptions}
                            batchesLoading={batchesLoading}
                            onBatchChange={handleBatchChange}
                        />
                    )}

                    <ModulePushFields {...modulePushFieldProps} disabled={isSaving} />

                    {/* Optional: questions are read from the uploaded file and filled in on the right */}
                    <QuizDocumentUpload
                        fileList={quizFileList}
                        isImporting={isImporting}
                        warnings={importWarnings}
                        skipped={importSkipped}
                        totalFound={importTotalFound}
                        onFileChange={handleQuizFileChange}
                        removal={documentRemoval}
                    />
                </div>

                <QuestionsEditor
                    items={items}
                    questionCount={questionCount}
                    questionErrors={questionErrors}
                    passageErrors={passageErrors}
                    applyMarkToAll={applyMarkToAll}
                    isSaving={isSaving}
                    addQuestionAfter={addQuestionAfter}
                    addPassage={addPassage}
                    addQuestionAtEnd={addQuestionAtEnd}
                    handlePassageChange={handlePassageChange}
                    addSectionAfter={addSectionAfter}
                    removeItem={removeItem}
                    handleQuestionFieldChange={handleQuestionFieldChange}
                    handleMarkChange={handleMarkChange}
                    handleApplyMarkToAllChange={handleApplyMarkToAllChange}
                    handleSectionFieldChange={handleSectionFieldChange}
                    handleImageChange={handleImageChange}
                    handleImageRemove={handleImageRemove}
                    applySmartOptionsPaste={applySmartOptionsPaste}
                />
            </div>

            <NegativeMarkModal
                open={isNegativeMarkOpen}
                negativeMark={negativeMark}
                wrongAnswersPerDeduction={wrongAnswersPerDeduction}
                markPerQuestion={markPerQuestion}
                onClose={() => setIsNegativeMarkOpen(false)}
                onSubmit={(values) => {
                    setNegativeMark(values.negativeMark);
                    setWrongAnswersPerDeduction(values.wrongAnswersPerDeduction);
                    setIsNegativeMarkOpen(false);
                }}
            />

            <div className="question-detail-actions">
                <Button variant="secondary" className="popup-modal__button" onClick={() => setIsNegativeMarkOpen(true)} disabled={isSaving}>
                    Negative Mark
                </Button>
                <Button variant="secondary" className="popup-modal__button" onClick={handleCancelClick} disabled={isSaving}>
                    Cancel
                </Button>
                <Button variant="primary" className="popup-modal__button" onClick={handleUpdateOrCreate} loading={isSaving} disabled={isSaving || isImporting}>
                    {isEditMode ? 'Update' : 'Create'}
                </Button>
            </div>
        </div>
    );
};

export default QuestionDetail;
