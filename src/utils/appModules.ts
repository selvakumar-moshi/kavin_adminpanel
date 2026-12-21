// The app modules a record can point to: `label` is what the dropdown shows, `value` is what is sent as `moduleName`.
// One fixed list, shared by the Notification form and the material / live class / quiz forms. Add / remove / rename as needed.
export const APP_MODULE_OPTIONS: { value: string; label: string }[] = [
    { value: 'SRB / DRB Cooperative Courses', label: 'SRB / DRB Cooperative Courses' },
    { value: 'TNPSC Courses', label: 'TNPSC Courses' },
    { value: 'Other Competitive Exams', label: 'Other Competitive Exams' },
    { value: 'Free Competitive Exam Tests', label: 'Free Competitive Exam Tests' },
    { value: 'Government / Private Jobs', label: 'Government / Private Jobs' },
    { value: 'School Book Revision', label: 'School Book Revision' },
    { value: 'Previous Year Questions', label: 'Previous Year Questions' },
    { value: 'Current Affairs', label: 'Current Affairs' },
    { value: 'Syllabus Wise Tests', label: 'Syllabus Wise Tests' },
    { value: 'Courses', label: 'My Course' },
    { value: 'Daily Test', label: 'Daily Test' },
    { value: 'Book Stall', label: 'Book Stall'}
];
