import Super_Sales from "../config/Axios";

export interface SyllabusWisePayload {
    title: string;
    description: string;
    amount: number;
    folderId: string;
    // The admission period, as calendar days (YYYY-MM-DD)
    batchFrom: string;
    batchTo: string;
    // How many months each student can use the plan from the day they join; empty = not set
    accessMonths: string;
}

// A plan's optional files: a new image / PDF, or removeImage / removeFile to take the saved one away
export interface SyllabusWiseSaveOptions {
    image?: File;
    removeImage?: boolean;
    file?: File;
    removeFile?: boolean;
    // Update only: clears the saved accessMonths, so the access never ends
    removeExpireAt?: boolean;
    // Create only: pushes the new plan to every student
    sendPush?: boolean;
}

// A plan on create / update goes as FormData: its fields, plus the optional files
const buildSyllabusWiseFormData = (payload: SyllabusWisePayload, options?: SyllabusWiseSaveOptions) => {
    const formData = new FormData();
    formData.append('title', payload.title);
    formData.append('description', payload.description);
    formData.append('amount', String(payload.amount));
    formData.append('folderId', payload.folderId || '');
    formData.append('batchFrom', payload.batchFrom);
    formData.append('batchTo', payload.batchTo);
    if (payload.accessMonths) formData.append('accessMonths', payload.accessMonths);
    if (options?.removeExpireAt) formData.append('removeExpireAt', 'true');
    if (options?.image) formData.append('image', options.image);
    if (options?.removeImage) formData.append('removeImage', 'true');
    if (options?.file) formData.append('file', options.file);
    if (options?.removeFile) formData.append('removeFile', 'true');
    if (options?.sendPush !== undefined) formData.append('sendPush', String(options.sendPush));
    return formData;
};

// A Syllabus Wise plan given to a user on Edit User
// PUT /Enrollment/{enrollmentId}/refund and PUT /SyllabusWise/payments/{paymentId}/refund
export interface RefundPayload {
    refundStatus: string;
    refundReference: string;
    sendPush: boolean;
}

export interface UserSyllabusEntry {
    planId: string;
    paymentRequired: boolean;
}

export interface LiveClassPayload {
    title: string;
    description: string;
    youTubeLink: string;
    googleMeetLink: string;
    // Optional: only sent when chosen
    date?: string;
    startTime?: string;
    endTime?: string;
    status?: string;
    liveClassesType?: string;
    courseId?: string;
    batchId?: string;
    // The app module it opens (by name) and whether saving it sends a push
    moduleName?: string;
    sendPush?: boolean;
}

// The app-wide settings: the links / contacts the mobile app shows and the info messages of its screens
export interface AppSettingsPayload {
    youtubeLink: string;
    learningHubLink: string;
    whatsappChannelLink: string;
    instagramLink: string;
    facebookLink: string;
    telegramLink: string;
    supportEmail: string;
    whatsappNumber: string;
    infoMessages: {
        login: string;
        payment: string;
        batch: string;
        quiz: string;
    };
    // Who Google Pay payments go to
    googlePayment: {
        name: string;
        phoneNumber: string;
    };
    // Editable: the passed students the app shows, each with their mark
    totalPassed: AppSettingsPassedStudent[];
    // The saved banners, in order ([] when there are none). Sent: the saved ones to keep - one left out is removed.
    // New images are uploaded on their own (POST /AppSettings/banner).
    bannerUrl: string[];
    // Counts the server works out: sent back as they were loaded, never edited here
    totalStudents: number;
    totalQuestions: number;
    averageRating: number;
    totalRatings: number;
}

export interface AppSettingsPassedStudent {
    name: string;
    mark: number;
}

// What GET /AppSettings returns (inside `data`): the same shape as the create / update body
export type AppSettingsResponse = AppSettingsPayload;

// A course on create / update: its fields, plus an optional new `image` or `removeImage` to take the saved one away
export interface CourseSaveOptions {
    image?: File;
    removeImage?: boolean;
}

const buildCourseFormData = (courseName: string, courseDescription: string, courseAmount: number, options?: CourseSaveOptions) => {
    const formData = new FormData();
    formData.append('courseName', courseName);
    formData.append('courseDescription', courseDescription);
    formData.append('courseAmount', String(courseAmount));
    if (options?.image) formData.append('image', options.image);
    if (options?.removeImage) formData.append('removeImage', 'true');
    return formData;
};

const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } };

// The app module a record opens (by name) and whether saving it sends a push; added to the material / live class / quiz saves
export interface ModulePushPayload {
    moduleName: string;
    sendPush: boolean;
}

// Optional image of a folder / sub folder: a new `file`, or `removeImage` to take the saved one away
export interface FolderImageOptions {
    file?: File;
    removeImage?: boolean;
}

// A nested sub folder goes as `<prefix>[i]` (a plain name) or `<prefix>[i].name` + its own `.subFolders[j]` (one with something inside)
const appendFolderTree = (formData: FormData, prefix: string, nodes: unknown[]) => {
    nodes.forEach((node, index) => {
        const key = `${prefix}[${index}]`;
        if (typeof node === 'string') {
            formData.append(key, node);
            return;
        }
        const tree = node as { name: string; subFolders?: unknown[] };
        formData.append(`${key}.name`, tree.name);
        appendFolderTree(formData, `${key}.subFolders`, tree.subFolders || []);
    });
};

const buildFolderFormData = (fields: Record<string, string>, subFolders: unknown[], image?: FolderImageOptions) => {
    const formData = new FormData();
    Object.entries(fields).forEach(([name, value]) => formData.append(name, value));
    appendFolderTree(formData, 'subFolders', subFolders);
    // Both are optional: only what was chosen is sent
    if (image?.file) formData.append('file', image.file);
    if (image?.removeImage) formData.append('removeImage', 'true');
    return formData;
};

class LearningAPI {
    getSSLogin(email: string, password: string) {
        return Super_Sales.post(`/Auth/login`, { email, password });
    }

    getRegister(firstName: string, lastName: string, phoneNumber: string, email: string, password: string, district?: string, confirmPassword?: string) {
        return Super_Sales.post(`/Auth/register`, { firstName, lastName, email, phoneNumber, district, password, confirmPassword });
    }

    resetUserPassword(id: string) {
        return Super_Sales.post(`/User/${id}/reset-password`);
    }

    resetUserDevice(id: string) {
        return Super_Sales.post(`/User/${id}/reset-device`);
    }

    getUsersDownload() {
        return Super_Sales.get('/User/download', { responseType: 'blob' });
    }

    getAppSettings() {
        return Super_Sales.get('/AppSettings');
    }

    // JSON body: POST creates the settings, PUT updates them
    createAppSettings(payload: AppSettingsPayload) {
        return Super_Sales.post('/AppSettings', payload);
    }

    updateAppSettings(payload: AppSettingsPayload) {
        return Super_Sales.put('/AppSettings', payload);
    }

    // Multipart: a new banner image, as `image`
    // Multipart: new banner images, each as `images`; they are added after the saved ones
    uploadAppSettingsBanners(images: File[]) {
        const formData = new FormData();
        images.forEach((image) => formData.append('images', image));
        return Super_Sales.post('/AppSettings/banner', formData, MULTIPART);
    }

    getNotificationRecipients(batchId: string) {
        return Super_Sales.get('/Notification/recipients', { params: { batchId } });
    }

    getUsers(searchTerm?: string, globalFilter?: Record<string, string>, pageNumber?: number, pageSize?: number) {
        return Super_Sales.post('/User', {
            searchTerm: searchTerm || '',
            globalFilter: globalFilter || {},
            pageNumber: pageNumber || 1,
            pageSize: pageSize || 10,
        });
    }

    getUserById(id: string) {
        return Super_Sales.get(`/User/${id}`);
    }

    // `syllabus`: the Syllabus Wise plans newly given to the user
    updateUser(id: string, firstName: string, lastName: string, phoneNumber: string, district: string, courses?: { courseId: string; batchId: string; mode?: string; fromBatchId?: string; paymentRequired?: boolean; reason?: string }[], syllabus?: UserSyllabusEntry[]) {
        return Super_Sales.put(`/User/${id}`, { firstName, lastName, phoneNumber, district, courses: courses || [], syllabus: syllabus || [] });
    }

    deleteUser(id: string) {
        return Super_Sales.delete(`/User/${id}`);
    }

    updateEnrollmentStatus(enrollmentId: string, status: string, paymentMethod: string, transactionReference: string) {
        return Super_Sales.put(`/Enrollment/${enrollmentId}/status`, { status, paymentMethod, transactionReference, sendPush: true });
    }

    getSyllabusWisePaymentsDownload() {
        return Super_Sales.get('/SyllabusWise/payments/download', { responseType: 'blob' });
    }

    updateSyllabusWisePaymentStatus(paymentId: string, paymentStatus: string) {
        return Super_Sales.put(`/SyllabusWise/payments/${paymentId}/status`, { paymentStatus, sendPush: true });
    }

    // Excess payment refunds: marks the extra amount a user paid as refunded, with the refund's transaction reference
    refundEnrollmentExcess(enrollmentId: string, payload: RefundPayload) {
        return Super_Sales.put(`/Enrollment/${enrollmentId}/refund`, payload);
    }

    refundSyllabusWiseExcess(paymentId: string, payload: RefundPayload) {
        return Super_Sales.put(`/SyllabusWise/payments/${paymentId}/refund`, payload);
    }

    refundBookStallOrderExcess(orderId: string, payload: RefundPayload) {
        return Super_Sales.put(`/BookStall/orders/${orderId}/refund`, payload);
    }

    // `courseType` ("All" / "Paid" / "Free") is only sent when given; other callers still get every course
    getCourses(courseType?: string) {
        return Super_Sales.get('/Course', { params: courseType ? { courseType } : undefined });
    }

    getCourseById(id: string) {
        return Super_Sales.get(`/Course/${id}`);
    }

    // Multipart: courseName, courseDescription, courseAmount, and optionally `image` (a new picture) or `removeImage`
    createCourse(courseName: string, courseDescription: string, courseAmount: number, options?: CourseSaveOptions) {
        return Super_Sales.post('/Course', buildCourseFormData(courseName, courseDescription, courseAmount, options), MULTIPART);
    }

    updateCourse(id: string, courseName: string, courseDescription: string, courseAmount: number, options?: CourseSaveOptions) {
        return Super_Sales.put(`/Course/${id}`, buildCourseFormData(courseName, courseDescription, courseAmount, options), MULTIPART);
    }

    deleteCourse(id: string) {
        return Super_Sales.delete(`/Course/${id}`);
    }

    getAllEnrollment(){
        return Super_Sales.get(`/Enrollment`);
    }

    getEnrollmentDownload(courseId: string) {
        return Super_Sales.get(`/Enrollment/course/${courseId}/download`, { responseType: 'blob' });
    }

    getBatches(courseId: string, searchTerm?: string, globalFilter?: Record<string, string>, pageNumber?: number, pageSize?: number) {
        return Super_Sales.post('/Batch/search', {
            courseId,
            searchTerm: searchTerm || '',
            globalFilter: globalFilter || {},
            pageNumber: pageNumber || 1,
            pageSize: pageSize || 10,
        });
    }

    // Batch create / update are multipart form data: the fields, an optional `file` (PDF) and, on update, `removeFile`
    createBatch(formData: FormData) {
        return Super_Sales.post('/Batch', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
    }

    updateBatch(id: string, formData: FormData) {
        return Super_Sales.put(`/Batch/${id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
    }

    deleteBatch(id: string) {
        return Super_Sales.delete(`/Batch/${id}`);
    }

    getStudyMaterials(searchTerm?: string, courseId?: string, material?: string, globalFilter?: Record<string, string>, pageNumber?: number, pageSize?: number) {
        return Super_Sales.post('/StudyMaterial/search', {
            searchTerm: searchTerm || '',
            courseId: courseId || '',
            material: material || '',
            globalFilter: globalFilter || {},
            pageNumber: pageNumber || 1,
            pageSize: pageSize || 10,
        });
    }

    createStudyMaterial(formData: FormData) {
        return Super_Sales.post('/StudyMaterial', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
    }

    updateStudyMaterial(id: string, formData: FormData) {
        return Super_Sales.put(`/StudyMaterial/${id}`, formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
    }

    deleteStudyMaterial(id: string) {
        return Super_Sales.delete(`/StudyMaterial/${id}`);
    }

    getQuestionPaper(searchTerm?: string, courseId?: string, globalFilter?: Record<string, string>, pageNumber?: number, pageSize?: number) {
        return Super_Sales.post('/QuestionPaper/search', {
            searchTerm: searchTerm || '',
            courseId: courseId || '',
            globalFilter: globalFilter || {},
            pageNumber: pageNumber || 1,
            pageSize: pageSize || 10,
        });
    }

    createQuestionPaper(formData: FormData) {
        return Super_Sales.post('/QuestionPaper', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
    }

    updateQuestionPaper(id: string, formData: FormData) {
        return Super_Sales.put(`/QuestionPaper/${id}`, formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
    }

    deleteQuestionPaper(id: string) {
        return Super_Sales.delete(`/QuestionPaper/${id}`);
    }

    getVideoMaterials(searchTerm?: string, courseId?: string, material?: string, globalFilter?: Record<string, string>, pageNumber?: number, pageSize?: number) {
        return Super_Sales.post('/VideoMaterial/search', {
            searchTerm: searchTerm || '',
            courseId: courseId || '',
            material: material || '',
            globalFilter: globalFilter || {},
            pageNumber: pageNumber || 1,
            pageSize: pageSize || 10,
        });
    }

    // `extra` adds moduleName / sendPush to the body
    createVideoMaterial(title: string, description: string, courseId: string, batchId: string, youtubeLink: string, materialToView: string, extra?: ModulePushPayload) {
        return Super_Sales.post('/VideoMaterial', { title, description, courseId, batchId, youtubeLink, materialToView, ...extra });
    }

    updateVideoMaterial(id: string, title: string, description: string, courseId: string, batchId: string, youtubeLink: string, materialToView: string, extra?: ModulePushPayload) {
        return Super_Sales.put(`/VideoMaterial/${id}`, { title, description, courseId, batchId, youtubeLink, materialToView, ...extra });
    }

    deleteVideoMaterial(id: string) {
        return Super_Sales.delete(`/VideoMaterial/${id}`);
    }

    getDashboardCounts() {
        return Super_Sales.get('/Dashboard/counts');
    }

    getQuizzes(searchTerm?: string, globalFilter?: Record<string, string>, pageNumber?: number, pageSize?: number, quizType?: string, quizToView?: string, status?: string) {
        return Super_Sales.post('/quiz/search', {
            searchTerm: searchTerm || '',
            globalFilter: globalFilter || {},
            pageNumber: pageNumber || 1,
            pageSize: pageSize || 10,
            // Only sent when a tab is active (e.g. "competitive" / "school"); other callers still get every quiz
            ...(quizType ? { quizType } : {}),
            ...(quizToView ? { quizToView } : {}),
            // "Draft", "Published" or "All"
            ...(status ? { status } : {}),
        });
    }

    getQuizById(id: string) {
        return Super_Sales.get(`/quiz/${id}`);
    }

    createQuiz(formData: FormData) {
        return Super_Sales.post('/quiz', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
    }

    updateQuiz(id: string, formData: FormData) {
        return Super_Sales.put(`/quiz/${id}`, formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
    }

    // Detaches the uploaded document from the quiz (multipart, like the rest of this endpoint)
    removeQuizSourceFile(id: string) {
        const formData = new FormData();
        formData.append('removeSourceFile', 'true');
        return this.updateQuiz(id, formData);
    }

    deleteQuiz(id: string) {
        return Super_Sales.delete(`/quiz/${id}`);
    }

    // startDate / endDate / expireAt are optional and only sent when filled in
    publishQuiz(id: string, schedule?: { startDate?: string; endDate?: string; expireAt?: string }) {
        return Super_Sales.post(`/quiz/${id}/publish`, { ...schedule });
    }

    getFolders() {
        return Super_Sales.get('/Folder');
    }

    // Folder / Sub Folder create and update are sent as multipart form data: name (and folderId), the nested sub folders as
    // subFolders[i].name / subFolders[i].subFolders[j] ..., and optionally `file` (the image) and `removeImage`
    createFolder(name: string, subFolders: unknown[] = [], image?: FolderImageOptions) {
        return Super_Sales.post('/Folder', buildFolderFormData({ name }, subFolders, image), MULTIPART);
    }

    updateFolder(id: string, name: string, subFolders: unknown[] = [], image?: FolderImageOptions) {
        return Super_Sales.put(`/Folder/${id}`, buildFolderFormData({ name }, subFolders, image), MULTIPART);
    }

    deleteFolder(id: string) {
        return Super_Sales.delete(`/Folder/${id}`);
    }

    getSubFolders(folderId: string) {
        return Super_Sales.get('/SubFolder', { params: { folderId } });
    }

    createSubFolder(name: string, folderId: string, subFolders: unknown[] = [], image?: FolderImageOptions) {
        return Super_Sales.post('/SubFolder', buildFolderFormData({ name, folderId }, subFolders, image), MULTIPART);
    }

    updateSubFolder(id: string, name: string, folderId: string, subFolders: unknown[] = [], image?: FolderImageOptions) {
        return Super_Sales.put(`/SubFolder/${id}`, buildFolderFormData({ name, folderId }, subFolders, image), MULTIPART);
    }

    deleteSubFolder(id: string) {
        return Super_Sales.delete(`/SubFolder/${id}`);
    }

    // Modules (the cards of the app home). Create / update are multipart form data: moduleName, description, route,
    // position, itemType (course, batch, quiz, studyMaterial, videoMaterial, questionPaper, liveClass, syllabusMaterial;
    // left out on update keeps the saved one, "" clears it) and optionally `moduleImage` (the file)
    getModules() {
        return Super_Sales.get('/Module');
    }

    getModuleById(id: string) {
        return Super_Sales.get(`/Module/${id}`);
    }

    createModule(formData: FormData) {
        return Super_Sales.post('/Module', formData, MULTIPART);
    }

    updateModule(id: string, formData: FormData) {
        return Super_Sales.put(`/Module/${id}`, formData, MULTIPART);
    }

    deleteModule(id: string) {
        return Super_Sales.delete(`/Module/${id}`);
    }

    importQuiz(file: File) {
        const formData = new FormData();
        formData.append('file', file);
        return Super_Sales.post('/Quiz/import', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
    }

    copyQuiz(quizId: string, courseId: string, batchId: string, title: string, quizToView: string) {
        return Super_Sales.post('/Quiz/copy', { quizId, courseId, batchId, title, quizToView });
    }

    getQuizRankList(quizId: string, batchId?: string, quizType?: string, quizToView?: string) {
        // Only the filters that apply are sent, e.g. /Quiz/{id}/rank-list?batchId=..&quizType=competitive&quizToView=Paid
        return Super_Sales.get(`/Quiz/${quizId}/rank-list`, {
            params: {
                ...(batchId ? { batchId } : {}),
                ...(quizType ? { quizType } : {}),
                ...(quizToView ? { quizToView } : {}),
            },
        });
    }
    getQuizRankListDownload(quizId: string) {
        return Super_Sales.get(`/Quiz/${quizId}/rank-list/download`, { responseType: 'blob' });
    }

    getNotifications(searchTerm?: string, globalFilter?: Record<string, string>, pageNumber?: number, pageSize?: number, notificationType?: string) {
        return Super_Sales.post('/Notification/search', {
            searchTerm: searchTerm || '',
            // '' lists every type
            notificationType: notificationType || '',
            globalFilter: globalFilter || {},
            pageNumber: pageNumber || 1,
            pageSize: pageSize || 10,
        });
    }

    // Sent as multipart form data: title, description, link, startDate, endDate, notificationType and the optional file
    createNotification(formData: FormData) {
        return Super_Sales.post('/Notification', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
    }

    updateNotification(id: string, formData: FormData) {
        return Super_Sales.put(`/Notification/${id}`, formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
    }

    // `syllabusType`: "video", "study" or "all" (the default, every type)
    searchSyllabusMaterials(searchTerm?: string, folderId?: string, subFolderId?: string, pageNumber?: number, pageSize?: number, syllabusType = 'all') {
        return Super_Sales.post('/SyllabusMaterial/search', {
            searchTerm: searchTerm || '',
            folderId: folderId || '',
            subFolderId: subFolderId || '',
            pageNumber: pageNumber || 1,
            pageSize: pageSize || 10,
            syllabusType,
        });
    }

    // Sent as multipart form data: title, description, folderId, subFolderId, syllabusType, link and the PDF as `file`
    createSyllabusMaterial(formData: FormData) {
        return Super_Sales.post('/SyllabusMaterial', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
    }

    updateSyllabusMaterial(id: string, formData: FormData) {
        return Super_Sales.put(`/SyllabusMaterial/${id}`, formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
    }

    deleteSyllabusMaterial(id: string) {
        return Super_Sales.delete(`/SyllabusMaterial/${id}`);
    }

    getSyllabusWiseList() {
        return Super_Sales.get('/SyllabusWise');
    }

    getSyllabusWiseById(id: string) {
        return Super_Sales.get(`/SyllabusWise/${id}`);
    }

    // Multipart, like the course: the plan's fields plus an optional `image` / `removeImage`
    createSyllabusWise(payload: SyllabusWisePayload, options?: SyllabusWiseSaveOptions) {
        return Super_Sales.post('/SyllabusWise', buildSyllabusWiseFormData(payload, options), MULTIPART);
    }

    updateSyllabusWise(id: string, payload: SyllabusWisePayload, options?: SyllabusWiseSaveOptions) {
        return Super_Sales.put(`/SyllabusWise/${id}`, buildSyllabusWiseFormData(payload, options), MULTIPART);
    }

    deleteSyllabusWise(id: string) {
        return Super_Sales.delete(`/SyllabusWise/${id}`);
    }

    // ---- Book Stall: books (multipart FormData built by the page) and students' orders
    searchBookStall(body: { searchTerm?: string; bookStallType?: string; pageNumber?: number; pageSize?: number }) {
        return Super_Sales.post('/BookStall/search', body);
    }

    getBookStallById(id: string) {
        return Super_Sales.get(`/BookStall/${id}`);
    }

    createBookStall(formData: FormData) {
        return Super_Sales.post('/BookStall', formData, MULTIPART);
    }

    updateBookStall(id: string, formData: FormData) {
        return Super_Sales.put(`/BookStall/${id}`, formData, MULTIPART);
    }

    deleteBookStall(id: string) {
        return Super_Sales.delete(`/BookStall/${id}`);
    }

    searchBookStallOrders(body: { searchTerm?: string; status?: string; bookStallType?: string; pageNumber?: number; pageSize?: number }) {
        return Super_Sales.post('/BookStall/orders/search', body);
    }

    // PUT /BookStall/orders/{id}/status: { status, rejectReason?, cancelReason?, courierLink?, courierNumber?, sendPush }
    updateBookStallOrderStatus(orderId: string, body: { status: string; rejectReason?: string; cancelReason?: string; courierLink?: string; courierNumber?: string; sendPush: boolean }) {
        return Super_Sales.put(`/BookStall/orders/${orderId}/status`, body);
    }

    getLiveClasses() {
        return Super_Sales.get('/LiveClasses');
    }

    getLiveClassById(id: string) {
        return Super_Sales.get(`/LiveClasses/${id}`);
    }

    createLiveClass(payload: LiveClassPayload) {
        return Super_Sales.post('/LiveClasses', payload);
    }

    updateLiveClass(id: string, payload: LiveClassPayload) {
        return Super_Sales.put(`/LiveClasses/${id}`, payload);
    }

    deleteLiveClass(id: string) {
        return Super_Sales.delete(`/LiveClasses/${id}`);
    }

    // Send the notification as a push now / cancel its push
    sendNotificationPush(id: string) {
        return Super_Sales.post(`/Notification/${id}/push`);
    }

    cancelNotificationPush(id: string) {
        return Super_Sales.post(`/Notification/${id}/push/cancel`);
    }

    deleteNotification(id: string) {
        return Super_Sales.delete(`/Notification/${id}`);
    }

    // Deletes several records at once: POST /{resource}/bulk-delete with { ids: [...] }
    bulkDelete(resource: BulkDeleteResource, ids: string[]) {
        return Super_Sales.post(`/${resource}/bulk-delete`, { ids });
    }
}

// The resources that have a bulk-delete endpoint
export type BulkDeleteResource =
    | 'Batch'
    | 'Course'
    | 'Notification'
    | 'Module'
    | 'Quiz'
    | 'StudyMaterial'
    | 'VideoMaterial'
    | 'QuestionPaper'
    | 'LiveClasses'
    | 'SyllabusMaterial'
    | 'SyllabusWise'
    | 'Folder'
    | 'SubFolder';

export interface QuizQuestionInput {
    questionText: string;
    optionA: string;
    optionB: string;
    optionC: string;
    optionD: string;
    correctOption: string;
}

const learningAPI = new LearningAPI();

export { learningAPI };
export default learningAPI;