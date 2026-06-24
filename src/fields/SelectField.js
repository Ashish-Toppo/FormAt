import BaseField from './BaseField.js';
import { createElement } from '../utils/DOM.js';

class SelectField extends BaseField {
    createViewElement() {
        let displayTexts = [];
        const vals = Array.isArray(this.value) ? this.value : (this.value ? [this.value] : []);
        const labelKey = this.config.labelKey || 'label';
        const valueKey = this.config.valueKey || 'value';
        
        vals.forEach(val => {
            const opt = (this.config.options || []).find(o => {
                const oVal = typeof o === 'object' ? (o[valueKey] !== undefined ? o[valueKey] : o.value) : o;
                return String(oVal) === String(val);
            });
            if (opt) {
                const label = typeof opt === 'object' ? (opt[labelKey] !== undefined ? opt[labelKey] : opt.label) : opt;
                displayTexts.push(label);
            } else {
                displayTexts.push(val); // fallback
            }
        });

        return createElement('div', {
            className: 'format-view-value',
            text: displayTexts.length > 0 ? displayTexts.join(', ') : '-'
        });
    }

    createInput() {
        const inputProps = {
            id: `format-input-${this.config.name}`,
            name: this.config.name,
            className: 'format-input format-select',
            on: {
                change: this.onChange.bind(this)
            }
        };

        if (this.config.multiple) {
            inputProps.multiple = 'multiple';
            this.value = Array.isArray(this.value) ? this.value : (this.value ? [this.value] : []);
            this.initialValue = [...this.value];
        }

        const selectEl = createElement('select', inputProps);
        
        this.renderOptionsList(selectEl, this.config.options || []);

        return selectEl;
    }

    renderOptionsList(selectEl, options) {
        selectEl.innerHTML = '';

        if (this.config.placeholder && !this.config.multiple) {
            const defaultOpt = createElement('option', { value: '', text: this.config.placeholder });
            defaultOpt.disabled = true;
            if (!this.value || this.value.length === 0) defaultOpt.selected = true;
            selectEl.appendChild(defaultOpt);
        }

        const labelKey = this.config.labelKey || 'label';
        const valueKey = this.config.valueKey || 'value';

        options.forEach(opt => {
            const isObj = typeof opt === 'object';
            const val = isObj ? (opt[valueKey] !== undefined ? opt[valueKey] : opt.value) : opt;
            const label = isObj ? (opt[labelKey] !== undefined ? opt[labelKey] : opt.label) : opt;

            const optEl = createElement('option', { value: val, text: label });

            if (this.config.multiple) {
                if (this.value && this.value.includes(val)) optEl.selected = true;
            } else {
                if (this.value == val) optEl.selected = true;
            }

            selectEl.appendChild(optEl);
        });

        if (this.config.readonly) {
            selectEl.setAttribute('disabled', 'true');
            selectEl.style.backgroundColor = '#e5e7eb';
        }
    }

    onChange(e) {
        if (this.config.multiple) {
            const selectedOptions = Array.from(e.target.selectedOptions).map(opt => opt.value);
            this.value = selectedOptions;
        } else {
            this.value = e.target.value;
        }
        this.format.triggerChange(this.config.name, this.value);
        this.clearError();
        if (typeof this.debouncedValidate === 'function') {
            this.debouncedValidate();
        }
    }

    async fetchDependentOptions(dependentValue, isInitial = false) {
        if (!dependentValue || !this.config.endpoint) {
            this.updateOptions([], isInitial);
            return;
        }

        const endpoint = this.config.endpoint.replace('{value}', encodeURIComponent(dependentValue));
        
        if (this.inputEl) {
            this.inputEl.disabled = true;
        }
        
        try {
            const response = await fetch(endpoint, {
                headers: { 'Accept': 'application/json' }
            });
            let data = await response.json();
            
            // Navigate nested data paths if provided (e.g., dataPath: "data.items")
            if (this.config.dataPath) {
                const parts = this.config.dataPath.split('.');
                parts.forEach(part => {
                    if (data) data = data[part];
                });
            }

            if (!Array.isArray(data)) {
                console.warn(`Dependent select endpoint for ${this.config.name} did not return an array. Found:`, typeof data);
                data = [];
            }

            this.updateOptions(data, isInitial);
        } catch (error) {
            console.error('Failed to fetch dependent options:', error);
            this.updateOptions([], isInitial);
        } finally {
            if (this.inputEl) {
                this.inputEl.disabled = false;
            }
        }
    }

    updateOptions(options, retainValue = false) {
        if (!retainValue) {
            this.value = this.config.multiple ? [] : '';
        }
        
        this.config.options = options; // store for label lookup
        
        if (this.inputEl) {
            if (this.format.config.mode === 'view') {
                const newView = this.createViewElement();
                this.inputEl.replaceWith(newView);
                this.inputEl = newView;
            } else {
                this.renderOptionsList(this.inputEl, options);
            }
        }
        
        if (!retainValue) {
            this.format.triggerChange(this.config.name, this.value);
        }
    }
}

export default SelectField;
