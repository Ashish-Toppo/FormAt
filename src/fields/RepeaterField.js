import BaseField from './BaseField.js';
import { createElement } from '../utils/DOM.js';
import FieldRegistry from '../core/FieldRegistry.js';

class RepeaterField extends BaseField {
    constructor(config, initialValue, formatInstance) {
        super(config, initialValue, formatInstance);
        this.rows = []; // Array of objects, where each object is { subFieldName: fieldInstance }
        this.subFieldsConfig = config.fields || [];
        
        // Ensure initialValue is an array
        this.value = Array.isArray(initialValue) ? initialValue : [];
        if (this.value.length === 0 && config.minRows && formatInstance.config.mode !== 'view') {
            for(let i=0; i<config.minRows; i++) this.value.push({});
        }
    }

    createViewElement() {
        const container = createElement('div', { className: 'format-repeater-container format-repeater-view' });
        
        this.value.forEach((rowData, index) => {
            const rowEl = createElement('div', { 
                className: 'format-repeater-row',
                role: 'group',
                'aria-label': `${this.config.label || 'Item'} ${index + 1}`
            });
            const fieldsWrapper = createElement('div', { className: 'format-repeater-row-fields' });
            
            if (this.config.layout && this.config.layout.columns) {
                fieldsWrapper.style.setProperty('--format-columns', this.config.layout.columns);
            }
            
            this.subFieldsConfig.forEach(subConfig => {
                const FieldClass = FieldRegistry.get(subConfig.type);
                if (FieldClass) {
                    const clonedConfig = { ...subConfig };
                    clonedConfig.name = `${this.config.name}[${index}].${subConfig.name}`;
                    const initialVal = rowData[subConfig.name] !== undefined ? rowData[subConfig.name] : null;
                    const fieldInstance = new FieldClass(clonedConfig, initialVal, this.format);
                    fieldsWrapper.appendChild(fieldInstance.render());
                }
            });
            
            rowEl.appendChild(fieldsWrapper);
            container.appendChild(rowEl);
        });
        
        if (this.value.length === 0) {
            container.textContent = '-';
        }
        
        return container;
    }

    createInput() {
        this.container = createElement('div', { className: 'format-repeater-container' });
        this.rowsWrapper = createElement('div', { className: 'format-repeater-rows' });
        this.container.appendChild(this.rowsWrapper);

        // Render initial rows based on value
        this.value.forEach(rowData => {
            this.addRow(rowData);
        });

        this.addBtn = createElement('button', {
            type: 'button',
            className: 'format-btn format-btn-secondary format-repeater-add',
            text: this.config.addText || '+ Add Row',
            'aria-label': `Add new ${this.config.label || 'Item'}`,
            on: {
                click: () => this.addRow({})
            }
        });
        
        this.container.appendChild(this.addBtn);

        return this.container;
    }

    addRow(rowData) {
        const rowIndex = this.rows.length;
        const rowInstances = {};

        const rowEl = createElement('div', { 
            className: 'format-repeater-row',
            role: 'group',
            'aria-label': `${this.config.label || 'Item'} ${rowIndex + 1}`
        });
        
        const fieldsWrapper = createElement('div', { className: 'format-repeater-row-fields' });
        if (this.config.layout && this.config.layout.columns) {
            fieldsWrapper.style.setProperty('--format-columns', this.config.layout.columns);
        }

        this.subFieldsConfig.forEach(subConfig => {
            const FieldClass = FieldRegistry.get(subConfig.type);
            if (!FieldClass) {
                console.error(`Field type ${subConfig.type} not registered in Repeater.`);
                return;
            }

            // Clone config to avoid mutating original schema
            const clonedConfig = { ...subConfig };
            // Ensure unique ID/name in DOM (optional, but good for labels)
            clonedConfig.name = `${this.config.name}[${rowIndex}].${subConfig.name}`;

            const initialVal = rowData[subConfig.name] !== undefined ? rowData[subConfig.name] : null;
            const fieldInstance = new FieldClass(clonedConfig, initialVal, this.format);
            
            // Sub-fields in a repeater might need their onChange bubbled up so Repeater can trigger its own
            // We can intercept the format.triggerChange for sub-fields, but for now we just rely on getFormData calling getValue
            
            rowInstances[subConfig.name] = fieldInstance;
            const fieldEl = fieldInstance.render();
            fieldsWrapper.appendChild(fieldEl);
        });

        rowEl.appendChild(fieldsWrapper);

        // Remove button
        const removeBtn = createElement('button', {
            type: 'button',
            className: 'format-repeater-remove',
            text: '✕',
            title: 'Remove Row',
            'aria-label': `Remove ${this.config.label || 'Item'} ${rowIndex + 1}`,
            on: {
                click: () => this.removeRow(rowEl, rowInstances)
            }
        });
        rowEl.appendChild(removeBtn);

        this.rows.push({ el: rowEl, instances: rowInstances });
        this.rowsWrapper.appendChild(rowEl);
        
        this.triggerChange();
    }

    removeRow(rowEl, rowInstances) {
        const index = this.rows.findIndex(r => r.instances === rowInstances);
        if (index > -1) {
            this.rows.splice(index, 1);
            rowEl.remove();
            this.reindexRows();
            this.triggerChange();
        }
    }

    reindexRows() {
        this.rows.forEach((row, rowIndex) => {
            row.el.setAttribute('aria-label', `${this.config.label || 'Item'} ${rowIndex + 1}`);
            
            const removeBtn = row.el.querySelector('.format-repeater-remove');
            if (removeBtn) {
                removeBtn.setAttribute('aria-label', `Remove ${this.config.label || 'Item'} ${rowIndex + 1}`);
            }

            for (const [subFieldName, instance] of Object.entries(row.instances)) {
                instance.config.name = `${this.config.name}[${rowIndex}].${subFieldName}`;
                
                if (instance.inputEl) {
                    instance.inputEl.name = instance.config.name;
                    instance.inputEl.id = `format-input-${instance.config.name}`;
                }
                
                // BaseField stores the label inside wrapper
                if (instance.wrapper) {
                    const label = instance.wrapper.querySelector('label');
                    if (label) {
                        label.setAttribute('for', `format-input-${instance.config.name}`);
                    }
                }
            }
        });
    }

    getValue() {
        return this.rows.map(row => {
            const rowData = {};
            for (const [name, instance] of Object.entries(row.instances)) {
                rowData[name] = instance.getValue();
            }
            return rowData;
        });
    }

    setValue(val) {
        this.value = Array.isArray(val) ? val : [];
        this.rowsWrapper.innerHTML = '';
        this.rows = [];
        this.value.forEach(rowData => this.addRow(rowData));
    }

    triggerChange() {
        // Trigger format's change so validation/conditions can run
        this.format.triggerChange(this.config.name, this.getValue());
    }

    showNestedError(path, message) {
        // path looks like "education[0].degree"
        const match = path.match(/\[(\d+)\]\.(.+)/);
        if (match) {
            const index = parseInt(match[1]);
            const subFieldName = match[2];
            
            if (this.rows[index] && this.rows[index].instances[subFieldName]) {
                this.rows[index].instances[subFieldName].showError(message);
            }
        } else {
            this.showError(message);
        }
    }
    
    clearError() {
        super.clearError();
        // clear all sub-errors
        this.rows.forEach(row => {
            for (const instance of Object.values(row.instances)) {
                instance.clearError();
            }
        });
    }
}

export default RepeaterField;
