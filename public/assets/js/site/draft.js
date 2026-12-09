const draftKey = 'cold-open-input';
export const saveDraft = (text) => sessionStorage.setItem(draftKey, text);
export function takeDraft() {
    try {
        const text = sessionStorage.getItem(draftKey) ?? '';
        sessionStorage.removeItem(draftKey);
        return text;
    }
    catch {
        return '';
    }
}
