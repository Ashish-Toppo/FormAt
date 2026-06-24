class QuillAdapter {
    constructor(textareaEl, config, onChangeCallback) {
        this.textareaEl = textareaEl;
        this.config = config;
        this.onChangeCallback = onChangeCallback;
        this.quill = null;
        
        // Quill replaces a div, not a textarea, so we create a wrapper
        this.container = document.createElement('div');
        this.textareaEl.parentNode.insertBefore(this.container, this.textareaEl);
        this.textareaEl.style.display = 'none'; // Hide the original textarea
    }

    async init() {
        if (!window.Quill) {
            console.warn('Quill.js is not loaded. Please include it via CDN.');
            return;
        }

        const quillConfig = {
            theme: 'snow',
            ...this.config.editorOptions
        };

        this.quill = new window.Quill(this.container, quillConfig);
        
        this.quill.on('text-change', () => {
            const html = this.quill.root.innerHTML;
            this.textareaEl.value = html; // Sync back to hidden textarea
            this.onChangeCallback(html);
        });
    }

    getValue() {
        return this.quill ? this.quill.root.innerHTML : this.textareaEl.value;
    }

    setValue(val) {
        if (this.quill) {
            // Clear and paste new html
            this.quill.clipboard.dangerouslyPasteHTML(val);
        } else {
            this.textareaEl.value = val;
        }
    }

    destroy() {
        if (this.quill) {
            this.container.remove();
            this.textareaEl.style.display = '';
        }
    }
}

export default QuillAdapter;
