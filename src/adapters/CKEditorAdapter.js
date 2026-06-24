class CKEditorAdapter {
    constructor(textareaEl, config, onChangeCallback) {
        this.textareaEl = textareaEl;
        this.config = config;
        this.onChangeCallback = onChangeCallback;
        this.editor = null;
    }

    async init() {
        if (!window.ClassicEditor) {
            console.warn('CKEditor 5 (ClassicEditor) is not loaded. Please include it via CDN.');
            return;
        }

        try {
            const editorConfig = this.config.editorOptions || {};
            this.editor = await window.ClassicEditor.create(this.textareaEl, editorConfig);
            
            this.editor.model.document.on('change:data', () => {
                const data = this.editor.getData();
                this.textareaEl.value = data; // Sync to textarea
                this.onChangeCallback(data);
            });
        } catch (error) {
            console.error('There was a problem initializing CKEditor 5:', error);
        }
    }

    getValue() {
        return this.editor ? this.editor.getData() : this.textareaEl.value;
    }

    setValue(val) {
        if (this.editor) {
            this.editor.setData(val);
        } else {
            this.textareaEl.value = val;
        }
    }

    destroy() {
        if (this.editor) {
            this.editor.destroy();
        }
    }
}

export default CKEditorAdapter;
