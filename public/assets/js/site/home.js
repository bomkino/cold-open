import { saveDraft } from './draft.js';
const form = document.querySelector('#start-form');
const writing = document.querySelector('#start-copy');
form?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!writing)
        return;
    if (!writing.value.trim()) {
        writing.setCustomValidity('Paste a few words to start.');
        writing.reportValidity();
        return;
    }
    try {
        saveDraft(writing.value);
        window.location.assign('/build/?from=home');
    }
    catch {
        writing.setCustomValidity('This browser could not carry the writing to the builder. Open Build a deck and paste it there.');
        writing.reportValidity();
    }
});
writing?.addEventListener('input', () => writing.setCustomValidity(''));
