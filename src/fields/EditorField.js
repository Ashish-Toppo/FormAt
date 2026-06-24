import BaseField from './BaseField.js';
import EditorRegistry from '../adapters/EditorRegistry.js';
import { createElement } from '../utils/DOM.js';

class EditorField extends BaseField {
    constructor(config, initialValue, formatInstance) {
        super(config, initialValue, formatInstance);
        this.driverName = config.driver || 'tinymce';
        this.adapter = null;
    }

    createViewElement() {
        const el = createElement('div', { className: 'format-view-value format-editor-view' });
        el.innerHTML = this.value || '-';
        return el;
    }

    createInput() {
        const textareaEl = createElement('textarea', {
            id: `format-input-${this.config.name}`,
            name: this.config.name,
            className: 'format-input format-editor'
        });

        textareaEl.value = this.value;

        // Initialize editor async after DOM is mounted
        setTimeout(() => this.initEditor(textareaEl), 0);

        return textareaEl;
    }

    async initEditor(textareaEl) {
        try {
            const AdapterClass = EditorRegistry.get(this.driverName);
            this.adapter = new AdapterClass(textareaEl, this.config, (value) => {
                this.value = value;
                this.format.triggerChange(this.config.name, this.value);
                this.clearError();
            });

            await this.adapter.init();
            
            if (this.value) {
                this.adapter.setValue(this.value);
            }
        } catch (error) {
            console.error('Failed to initialize editor adapter:', error);
            // Fallback to normal textarea onChange
            textareaEl.addEventListener('input', this.onChange.bind(this));
        }
    }

    getValue() {
        if (this.adapter) {
            return this.adapter.getValue();
        }
        return super.getValue();
    }

    setValue(val) {
        super.setValue(val);
        if (this.adapter) {
            this.adapter.setValue(val);
        }
    }

    destroy() {
        if (this.adapter && typeof this.adapter.destroy === 'function') {
            this.adapter.destroy();
        }
        if (typeof super.destroy === 'function') {
            super.destroy();
        }
    }
}

export default EditorField;
