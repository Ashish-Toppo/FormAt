class TinyAdapter {
    constructor(textareaEl, config, onChangeCallback) {
        this.textareaEl = textareaEl;
        this.config = config;
        this.onChangeCallback = onChangeCallback;
        this.editor = null;
    }

    async init() {
        if (!window.tinymce) {
            console.warn('TinyMCE is not loaded. Please include it via CDN or bundler.');
            return;
        }

        const tinyConfig = {
            target: this.textareaEl,
            height: 300,
            menubar: false,
            plugins: [
                'advlist', 'autolink', 'lists', 'link', 'image', 'charmap', 'preview',
                'anchor', 'searchreplace', 'visualblocks', 'code', 'fullscreen',
                'insertdatetime', 'media', 'table', 'code', 'help', 'wordcount'
            ],
            toolbar: 'undo redo | blocks | ' +
            'bold italic forecolor | alignleft aligncenter ' +
            'alignright alignjustify | bullist numlist outdent indent | ' +
            'removeformat | help',
            setup: (editor) => {
                this.editor = editor;
                editor.on('change keyup', () => {
                    editor.save(); // Sync to textarea
                    this.onChangeCallback(editor.getContent());
                });
            },
            ...this.config.editorOptions // allow overriding
        };

        await window.tinymce.init(tinyConfig);
    }

    getValue() {
        return this.editor ? this.editor.getContent() : this.textareaEl.value;
    }

    setValue(val) {
        if (this.editor) {
            this.editor.setContent(val);
        } else {
            this.textareaEl.value = val;
        }
    }

    destroy() {
        if (this.editor) {
            this.editor.remove();
        }
    }
}

export default TinyAdapter;
