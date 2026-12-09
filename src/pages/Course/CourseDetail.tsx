import { Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import PopupModal from '../../components/PopupModal/PopupModal';
import Loader from '../../components/Loader/Loader';
import ToastMessages from '../../components/ToastMessages';
import Breadcrumbs from '../../components/Breadcrumb/Breadcrumbs';
import { useCourseDetailManagement } from './useCourseDetailHooks';
import CourseFormFields from './CourseFormFields';
import { formatDate } from '../../utils/dateUtils';
import BatchDetails from './BatchDetails';
import dot_Icon from '../../assets/dot_Icon.svg'
import person_add_Icon from '../../assets/person_add_Icon.svg'
import { usePageBodyClass } from '../../utils/pageBodyClass';
import InfoItem from '../../components/InfoItem/InfoItem';
import NoDataFound from '../../components/NoDataFound/NoDataFound';
import download_Icon from '../../assets/pngDownload.svg';

/** Applied to document.body while this page is shown; user.scss/Breadcrumbs.scss/Sidebar.scss target this for the hero-banner chrome. */
const COURSE_DETAIL_PAGE_BODY_CLASS = 'user-detail-page';

const CourseDetail = () => {
    usePageBodyClass(COURSE_DETAIL_PAGE_BODY_CLASS);

    const {
        courseDetail,
        loading,
        isSaving,
        isEditModalVisible,
        isDeleteModalVisible,
        formValues,
        formErrors,
        hasFormChanges,
        courseImageProps,
        openEditModal,
        closeEditModal,
        openDeleteModal,
        closeDeleteModal,
        handleInputChange,
        handleEditSubmit,
        handleDeleteConfirm,
        handleDownloadEnrollments,
        isDownloadingEnrollments,
        toastMessages,
        hideToast,
    } = useCourseDetailManagement();

    if (loading && !courseDetail) {
        return <Loader size="large" spinning={true} fullScreen={false} />;
    }

    if (!courseDetail) {
        return <NoDataFound type="nodata" description="Course Not found" />;
    }

    const menuItems: MenuProps['items'] = [
        {
            key: 'edit',
            label: 'Edit',
            onClick: openEditModal,
        },
        {
            key: 'delete',
            label: 'Delete',
            onClick: openDeleteModal,
        },
    ];

    return (
        <div className="course-detail-container">
            <div className="course-detail-container">
                <ToastMessages messages={toastMessages} onMessageClose={hideToast} />

                <Breadcrumbs
                    items={[
                        { label: 'Courses', path: '/course' },
                        { label: courseDetail.courseName, path: `/course/${courseDetail.id}` },
                    ]}
                />

                <div className='organization--user-details-view organization--user-profile-view'>
                    <div className='organization__user-details-main'></div>
                    <div className='organization__user-details-header'>
                        <div className='user-detail__info-main'>
                            {/* The course picture when there is one, otherwise its first two letters */}
                            {courseDetail.imageUrl ? (
                                <img className='organization__user-left-initial course-detail__image' src={courseDetail.imageUrl} alt={courseDetail.courseName} />
                            ) : (
                                <div className='organization__user-left-initial'>{courseDetail.courseName.substring(0, 2)}</div>
                            )}
                            <div className='user-detail__info-item-value'>{courseDetail.courseName}</div>
                        </div>

                        <Dropdown menu={{ items: menuItems }} overlayClassName="organization__user-details-actions-dropdown" trigger={['click']} placement="bottomRight">
                            <button type="button" className="dot-icon">
                                <img src={dot_Icon} alt="dot-icon" />
                            </button>
                        </Dropdown>
                    </div>
                    <div className='organization__user-details-content'>
                        <div className='organization__user-details-content-items'>
                            <InfoItem icon={person_add_Icon} label="Course Name:" value={courseDetail.courseName} />
                            {/* <InfoItem icon={person_add_Icon} label="Description:" value={courseDetail.courseDescription} /> */}
                            <InfoItem icon={person_add_Icon} label="Course Amount:" value={`₹${courseDetail.courseAmount}`} />
                            <InfoItem icon={person_add_Icon} label="Created At:" value={courseDetail.createdAt ? formatDate(courseDetail.createdAt) : ''} />
                            <InfoItem icon={person_add_Icon} label="Updated At:" value={courseDetail.updatedAt ? formatDate(courseDetail.updatedAt) : ''} />
                            <div
                                className="quiz-rank-list__download quiz-rank-list__download--white-icon"
                                onClick={isDownloadingEnrollments ? undefined : handleDownloadEnrollments}
                                aria-disabled={isDownloadingEnrollments}
                            >
                                <img src={download_Icon} alt="Download" />
                                {isDownloadingEnrollments ? 'Downloading...' : 'Download'}
                            </div>
                        </div>
                    </div>
                </div>

                <BatchDetails courseId={courseDetail.id} />

                {/* Edit Modal */}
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
                        Are you sure you want to delete the course <b>"{courseDetail.courseName}"</b>?
                    </div>
                </PopupModal>
            </div>          
        </div>
    );
};

export default CourseDetail;
