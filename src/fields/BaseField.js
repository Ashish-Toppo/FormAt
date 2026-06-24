import { createElement, removeElement } from '../utils/DOM.js';

class BaseField {
    constructor(config, initialValue, formatInstance) {
        this.config = config;
        this.value = initialValue !== null ? initialValue : (config.defaultValue || '');
        this.initialValue = Array.isArray(this.value) ? [...this.value] : this.value;
        this.format = formatInstance;
        
        this.wrapper = null;
        this.inputEl = null;
        this.errorEl = null;
    }

    render() {
        this.wrapper = createElement('div', { 
            className: `format-field-wrapper format-field-${this.config.type}`
        });

        if (this.config.label) {
            const labelEl = createElement('label', {
                className: 'format-label',
                text: this.config.label,
                for: `format-input-${this.config.name}`
            });
            if (this.isRequired() && this.format.config.mode !== 'view') {
                const reqAst = createElement('span', { className: 'format-required-asterisk', text: '*' });
                labelEl.appendChild(reqAst);
            }
            this.wrapper.appendChild(labelEl);
        }

        if (this.format.config.mode === 'view') {
            this.inputEl = this.createViewElement();
        } else {
            this.inputEl = this.createInput();
            
            // Accessibility: link input to error and set required state
            if (this.inputEl && this.inputEl.setAttribute) {
                this.inputEl.setAttribute('aria-describedby', `format-error-${this.config.name}`);
                if (this.isRequired()) {
                    this.inputEl.setAttribute('aria-required', 'true');
                }
                this.inputEl.setAttribute('aria-invalid', 'false');

                if (this.config.readonly) {
                    this.inputEl.setAttribute('readonly', 'true');
                    this.inputEl.style.backgroundColor = '#e5e7eb';
                }
            }
        }
        
        this.wrapper.appendChild(this.inputEl);

        if (this.format.config.mode !== 'view') {
            this.errorEl = createElement('div', { 
                id: `format-error-${this.config.name}`,
                className: 'format-error-message',
                role: 'alert',
                'aria-live': 'polite'
            });
            this.wrapper.appendChild(this.errorEl);
        }

        return this.wrapper;
    }

    createViewElement() {
        const valStr = Array.isArray(this.value) ? this.value.join(', ') : String(this.value || '-');
        return createElement('div', {
            className: 'format-view-value',
            text: valStr
        });
    }

    createInput() {
        // To be overridden by subclasses
        const el = createElement('input', {
            id: `format-input-${this.config.name}`,
            name: this.config.name,
            type: 'text',
            className: 'format-input',
            value: this.value
        });
        
        return el;
    }

    getValue() {
        return this.value;
    }

    setValue(val) {
        this.value = val;
        if (this.inputEl && this.inputEl.value !== undefined) {
            this.inputEl.value = val;
        }
    }

    showInfo(message) {
        if (this.errorEl) {
            this.errorEl.textContent = message;
            this.errorEl.style.display = 'block';
            this.errorEl.style.color = '#3b82f6'; // Blue
        }
        if (this.inputEl && this.inputEl.classList) {
            this.inputEl.classList.remove('format-input-error');
            this.inputEl.setAttribute('aria-invalid', 'false');
        }
    }

    showError(message) {
        if (this.errorEl) {
            this.errorEl.textContent = message;
            this.errorEl.style.display = 'block';
            this.errorEl.style.color = ''; // Reset inline style
        }
        if (this.inputEl && this.inputEl.classList) {
            this.inputEl.classList.add('format-input-error');
            this.inputEl.setAttribute('aria-invalid', 'true');
            // Accessibility: Shift focus to the first errored element automatically when validated
            if (document.activeElement !== this.inputEl && !window.formatHasFocusError) {
                this.inputEl.focus();
                window.formatHasFocusError = true; // prevent multiple fields stealing focus
                setTimeout(() => window.formatHasFocusError = false, 100);
            }
        }
    }

    clearError() {
        if (this.errorEl) {
            this.errorEl.textContent = '';
            this.errorEl.style.display = 'none';
            this.errorEl.style.color = '';
        }
        if (this.inputEl && this.inputEl.classList) {
            this.inputEl.classList.remove('format-input-error');
            this.inputEl.setAttribute('aria-invalid', 'false');
        }
    }

    isRequired() {
        return this.config.rules && this.config.rules.some(r => r === 'required' || r.startsWith('required:'));
    }

    onChange(e) {
        this.value = e.target.value;
        this.format.triggerChange(this.config.name, this.value);
        this.clearError(); // Clear error on typing
        this.debouncedValidate();
    }

    debouncedValidate() {
        if (!this.config.rules || this.config.rules.length === 0) return;

        clearTimeout(this.validationTimer);
        this.validationTimer = setTimeout(async () => {
            const hasAsync = this.config.rules.some(r => typeof r === 'object' && r.async);
            
            if (hasAsync && this.value) {
                this.showInfo('Checking...');
            }

            const errors = await this.format.validator.validateField(this.config, this.value);
            
            if (errors.length > 0) {
                this.showError(errors[0]);
            } else {
                this.clearError();
                // Optional: success styling could go here
            }
        }, 500);
    }

    isDirty() {
        const current = this.value;
        const initial = this.initialValue;

        // Normalize empty values for comparison
        const isCurrentEmpty = current === null || current === undefined || current === '' || (Array.isArray(current) && current.length === 0);
        const isInitialEmpty = initial === null || initial === undefined || initial === '' || (Array.isArray(initial) && initial.length === 0);
        
        if (isCurrentEmpty && isInitialEmpty) return false;

        if (Array.isArray(current) && Array.isArray(initial)) {
            if (current.length !== initial.length) return true;
            for (let i = 0; i < current.length; i++) {
                if (current[i] !== initial[i]) return true;
            }
            return false;
        }

        return current !== initial;
    }

    show() {
        if (this.wrapper && this.config.type !== 'hidden') {
            this.wrapper.style.display = '';
        }
    }

    hide() {
        if (this.wrapper) {
            this.wrapper.style.display = 'none';
        }
    }

    isVisible() {
        if (!this.wrapper) return false;
        return this.wrapper.style.display !== 'none';
    }

    reset() {
        this.setValue(this.initialValue);
        this.clearError();
    }
}

export default BaseField;
