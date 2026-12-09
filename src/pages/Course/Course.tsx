import type { ReactNode } from 'react';
import { Tooltip } from 'antd';
import { ArrowRightOutlined } from '@ant-design/icons';
import Button from '../../components/Button/Button';
import EmptyValue from '../../components/EmptyValue/EmptyValue';
import PopupModal from '../../components/PopupModal/PopupModal';
import DropdownField from '../../components/DropdownField/DropdownField';
import Loader from '../../components/Loader/Loader';
import ToastMessages from '../../components/ToastMessages';
import { useCourseManagement } from './useCourseHooks';
import { COURSE_TYPE_OPTIONS, type CourseRecord } from './Constant';
import CourseFormFields from './CourseFormFields';
import { richTextToPlain } from '../../utils/richText';
import add_Icon from '../../assets/add_Icon.svg';
import PageTitle from '../../components/PageTitle';
import NoDataFound from '../../components/NoDataFound/NoDataFound';
import { BulkDeleteBar, SelectCheckbox, useBulkDelete } from '../../components/BulkDelete';

interface CourseProps {
    /** The Course / Syllabus Wise tab switcher */
    tabs?: ReactNode;
}

const Course = ({ tabs }: CourseProps) => {
    const {
        coursesArray,
        loading,
        courseType,
        handleCourseTypeChange,
        isCreateModalVisible,
        isEditModalVisible,
        isDeleteModalVisible,
        selectedCourse,
        formValues,
        formErrors,
        isSaving,
        hasFormChanges,
        courseImageProps,
        openCreateModal,
        closeCreateModal,
        closeEditModal,
        closeDeleteModal,
        handleInputChange,
        handleCreateSubmit,
        handleEditSubmit,
        handleDeleteConfirm,
        handleCardClick,
        reloadCourses,
        toastMessages,
        showSuccess,
        showError,
        hideToast,
    } = useCourseManagement();

    const bulkDelete = useBulkDelete({
        resource: 'Course',
        visibleIds: coursesArray.map((course: CourseRecord) => course.id),
        onDeleted: () => reloadCourses(),
        showSuccess,
        showError,
        noun: ['course', 'courses'],
    });
    const allSelected = coursesArray.length > 0 && bulkDelete.count === coursesArray.length;

    return (
        <div className="course-container">
            <ToastMessages messages={toastMessages} onMessageClose={hideToast} />
            <div className="report_main">
                <PageTitle title="Courses" />
                <div className="dl_filter_main" style={{ alignItems: 'center' }}>
                    {/* All / Paid / Free: reloads the courses from the API */}
                    <DropdownField
                        className="material-course-filter"
                        fields={[
                            {
                                name: 'courseType',
                                label: '',
                                placeholder: 'Select type',
                                options: COURSE_TYPE_OPTIONS,
                                allowClear: false,
                            },
                        ]}
                        values={{ courseType }}
                        onChange={(_, value) => handleCourseTypeChange(value)}
                    />
                    <BulkDeleteBar {...bulkDelete.barProps} />
                    <Button icon={<img src={add_Icon} alt="add-icon" />} variant="primary" className="page-title__button"  onClick={openCreateModal}>
                        Add Course
                    </Button>
                </div>
            </div>
            {tabs && <div className="report_main" style={{ marginBottom: 12 }}>{tabs}</div>}

            {/* Select all the cards shown (the card grid has no table header for it) */}
            {coursesArray.length > 0 && (
                <label className="course-select-all">
                    <SelectCheckbox
                        checked={allSelected}
                        indeterminate={bulkDelete.count > 0}
                        onChange={(checked) => bulkDelete.setSelection(checked ? coursesArray.map((course: CourseRecord) => course.id) : [])}
                        label="Select all courses"
                    />
                    <span>Select all</span>
                </label>
            )}

            {loading && coursesArray.length === 0 ? (
                <Loader size="large" spinning={true} fullScreen={false} />
            ) : coursesArray.length === 0 ? (
                <NoDataFound type="nodata" description="No courses available" />
            ) : (
                <div className="course-grid">
                    {coursesArray.map((course: CourseRecord) => {
                        const isSelected = bulkDelete.isSelected(course.id);
                        return (
                            <div
                                key={course.id}
                                className={`course-card${isSelected ? ' course-card--selected' : ''}`}
                                onClick={() => handleCardClick(course.id)}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter' || event.key === ' ') {
                                        event.preventDefault();
                                        handleCardClick(course.id);
                                    }
                                }}
                                role="button"
                                tabIndex={0}
                                data-testid={`course-card-${course.id}`}
                            >
                                {/* Selects the card for bulk delete without opening the course */}
                                <SelectCheckbox
                                    checked={isSelected}
                                    onChange={(checked) => bulkDelete.toggle(course.id, checked)}
                                    label={`Select ${course.courseName}`}
                                />
                                {/* The uploaded course picture, across the top of the card */}
                                {course.imageUrl && (
                                    <img className="course-card__image" src={course.imageUrl} alt={course.courseName} loading="lazy" />
                                )}
                                <div className="course-card__title" title={course.courseName}>{course.courseName}</div>
                                <EmptyValue className="course-card__description" value={richTextToPlain(course.courseDescription || '')} fallback="No description" />

                                <div className="course-card__footer">
                                    <div className="course-card__amount">₹{course.courseAmount.toLocaleString()}</div>
                                    {/* The whole card opens the course; the arrow is the visible "go" affordance */}
                                    <Tooltip title="Open course" placement="top">
                                        <span className="course-card__arrow" aria-hidden="true">
                                            <ArrowRightOutlined />
                                        </span>
                                    </Tooltip>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Create Course Modal */}
            <PopupModal
                open={isCreateModalVisible}
                onClose={closeCreateModal}
                onSubmit={handleCreateSubmit}
                title="Add Course"
                subtitle=""
                primaryButtonText="Create"
                secondaryButtonText="Cancel"
                showFooter={true}
                primaryButtonLoading={isSaving}
                primaryButtonDisabled={isSaving || !hasFormChanges}
                contentHeight="auto"
                minHeight={200}
                // The image field makes the form taller than PopupModal's default cap; grow up to the window height
                maxHeight="calc(100vh - 200px)"
            >
                <div style={{ padding: '0 8px' }}>
                    <CourseFormFields
                        values={formValues}
                        errors={formErrors}
                        onChange={handleInputChange}
                        disabled={isSaving}
                        image={courseImageProps}
                    />
                </div>
            </PopupModal>

            {/* Edit Course Modal */}
            <PopupModal
                open={isEditModalVisible}
                onClose={closeEditModal}
                onSubmit={handleEditSubmit}
                title="Edit Course"
                subtitle=""
                primaryButtonText="Update"
                secondaryButtonText="Cancel"
                showFooter={true}
                primaryButtonLoading={isSaving}
                primaryButtonDisabled={isSaving || !hasFormChanges}
                contentHeight="auto"
                minHeight={200}
            >
                <div style={{ padding: '0 8px' }}>
                    <CourseFormFields
                        values={formValues}
                        errors={formErrors}
                        onChange={handleInputChange}
                        disabled={isSaving}
                        image={courseImageProps}
                    />
                </div>
            </PopupModal>

            {/* Delete Confirmation Modal */}
            <PopupModal
                open={isDeleteModalVisible}
                onClose={closeDeleteModal}
                onSubmit={handleDeleteConfirm}
                title="Confirm Deletion"
                subtitle=""
                primaryButtonText="Delete"
                secondaryButtonText="Cancel"
                showFooter={true}
                primaryButtonLoading={isSaving}
                primaryButtonDisabled={isSaving}
                contentHeight="auto"
                minHeight={100}
            >
                <div className="popup-modal__content-content-text">
                    Are you sure you want to delete the course <b>"{selectedCourse?.courseName}"</b>?
                </div>
            </PopupModal>
        </div>
    );
};

export default Course;
