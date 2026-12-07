import { useEffect, useMemo, useRef, useState } from 'react';
import superSalesAPI from '../../services/LearningAPI';
// NOTE: no longer used by the notification form (it now only picks a module name); kept for reference.

export interface QuizCategory {
    quizToView: 'Paid' | 'Free';
    quizType: string;
}

export interface ModuleOption {
    id: string;
    moduleName: string;
    /** What the module's cards open: course, batch, quiz, studyMaterial, ... (empty when the module has no cards) */
    itemType: string;
}

export interface ItemOption {
    value: string;
    label: string;
}

const ITEM_PAGE_SIZE = 50;
const SEARCH_DELAY_MS = 300;

// A list response is either an array or the paged { items: [...] } wrapper
const toItems = (res: any): any[] => {
    const data = res?.data?.data;
    if (Array.isArray(data)) return data;
    return Array.isArray(data?.items) ? data.items : [];
};

// Each item type's list API. The paged search ones take the search text; the plain lists are filtered here.
// Always the item's own `id` is the value (never its courseId / batchId).
// Quizzes are narrowed to the chosen category (quizType + quizToView); without one every quiz is listed.
const ITEM_LOADERS: Record<string, (search: string, quizCategory?: QuizCategory) => Promise<any>> = {
    course: () => superSalesAPI.getCourses(),
    batch: (search) => superSalesAPI.getBatches('', search, undefined, 1, ITEM_PAGE_SIZE),
    quiz: (search, quizCategory) => superSalesAPI.getQuizzes(search, undefined, 1, ITEM_PAGE_SIZE, quizCategory?.quizType, quizCategory?.quizToView),
    studyMaterial: (search) => superSalesAPI.getStudyMaterials(search, undefined, undefined, undefined, 1, ITEM_PAGE_SIZE),
    videoMaterial: (search) => superSalesAPI.getVideoMaterials(search, undefined, undefined, undefined, 1, ITEM_PAGE_SIZE),
    questionPaper: (search) => superSalesAPI.getQuestionPaper(search, undefined, undefined, 1, ITEM_PAGE_SIZE),
    syllabusMaterial: (search) => superSalesAPI.searchSyllabusMaterials(search, undefined, undefined, 1, ITEM_PAGE_SIZE),
    liveClass: () => superSalesAPI.getLiveClasses(),
};

// Items a notification may point at. A quiz only when it is published and not expired (a draft or an expired quiz
// would open nothing useful in the app).
const ITEM_FILTERS: Record<string, (item: any) => boolean> = {
    quiz: (item) => item?.isExpired === false && String(item?.status ?? '').toLowerCase() === 'published',
};

// The backend matches itemType without regard to case; the same is done here
const normalizeItemType = (itemType: unknown): string => {
    const wanted = String(itemType ?? '').trim().toLowerCase();
    return Object.keys(ITEM_LOADERS).find((key) => key.toLowerCase() === wanted) || '';
};

// Two items can share a title (e.g. under different batches), so the batch is shown beside it
const toOption = (item: any): ItemOption => {
    const title = item.title || item.courseName || item.name || item.id;
    return { value: item.id, label: item.batchTitle ? `${title} - ${item.batchTitle}` : String(title) };
};

// Module + Item dropdowns of a notification: the modules are listed once the form is open; the items are those of the
// chosen module's itemType, searched on the server as the admin types
export const useModuleItems = (
    enabled: boolean,
    moduleId: string,
    selectedItemId: string,
    showError: (message: string) => void,
    quizCategory?: QuizCategory,
    /** Items of this type whatever the module is (a System Notification always points at a quiz) */
    forcedItemType?: string,
) => {
    // A primitive key, so a new category object with the same values doesn't reload the list
    const quizKey = quizCategory ? `${quizCategory.quizToView}|${quizCategory.quizType}` : '';
    const [modules, setModules] = useState<ModuleOption[]>([]);
    const [modulesLoading, setModulesLoading] = useState(false);
    const [items, setItems] = useState<ItemOption[]>([]);
    const [itemsLoading, setItemsLoading] = useState(false);
    const [search, setSearch] = useState('');
    // The label of the picked item stays available while a later search no longer lists it
    const pickedRef = useRef<ItemOption | null>(null);

    useEffect(() => {
        if (!enabled || modules.length > 0) return;
        setModulesLoading(true);
        superSalesAPI.getModules()
            .then((res) => setModules(toItems(res).map((module: any) => ({
                id: module.id,
                moduleName: module.moduleName,
                itemType: normalizeItemType(module.itemType),
            }))))
            .catch((error: any) => showError(error?.response?.data?.message || error?.message || 'Failed to load modules'))
            .finally(() => setModulesLoading(false));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled]);

    const itemType = normalizeItemType(forcedItemType) || modules.find((module) => module.id === moduleId)?.itemType || '';

    // Another module means another kind of item; another quiz category means other quizzes
    useEffect(() => {
        setSearch('');
        setItems([]);
    }, [itemType, quizKey]);

    useEffect(() => {
        if (!enabled || !itemType) return;
        let cancelled = false;
        const timer = setTimeout(() => {
            setItemsLoading(true);
            ITEM_LOADERS[itemType](search.trim(), itemType === 'quiz' ? quizCategory : undefined)
                .then((res) => {
                    if (cancelled) return;
                    const term = search.trim().toLowerCase();
                    const allowed = ITEM_FILTERS[itemType];
                    const options = toItems(res).filter((item) => !allowed || allowed(item)).map(toOption);
                    // The plain lists (course, live class) are not searched by the server
                    setItems(term ? options.filter((option) => option.label.toLowerCase().includes(term)) : options);
                })
                .catch((error: any) => {
                    if (!cancelled) showError(error?.response?.data?.message || error?.message || 'Failed to load items');
                })
                .finally(() => {
                    if (!cancelled) setItemsLoading(false);
                });
        }, search ? SEARCH_DELAY_MS : 0);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, itemType, search, quizKey]);

    const itemOptions = useMemo(() => {
        const picked = pickedRef.current;
        if (selectedItemId && picked && picked.value === selectedItemId && !items.some((option) => option.value === selectedItemId)) {
            return [picked, ...items];
        }
        return items;
    }, [items, selectedItemId]);

    // Remembers the picked item's label (called when the admin chooses one)
    const rememberItem = (value: string) => {
        pickedRef.current = items.find((option) => option.value === value) || null;
    };

    return {
        modules,
        modulesLoading,
        itemType,
        itemOptions,
        itemsLoading,
        setItemSearch: setSearch,
        rememberItem,
    };
};
