const draftKey = 'cold-open-input';
export const saveDraft = (text: string) => sessionStorage.setItem(draftKey, text);

export function takeDraft(): string {
  try {
    const text = sessionStorage.getItem(draftKey) ?? '';
    sessionStorage.removeItem(draftKey);
    return text;
  } catch {
    return '';
  }
}
