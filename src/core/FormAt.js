import FieldRegistry from './FieldRegistry.js';
import Validator from './Validator.js';
import PluginManager from './PluginManager.js';
import EventEmitter from '../utils/EventEmitter.js';
import { createElement, appendChildren } from '../utils/DOM.js';
import { submitForm } from '../utils/fetchHelper.js';

class FormAt extends EventEmitter {
    constructor(selector, config) {
        super();
        this.container = typeof selector === 'string' ? document.querySelector(selector) : selector;
        if (!this.container) {
            throw new Error(`Container element not found for selector: ${selector}`);
        }
        
        this.config = {
            method: 'POST',
            theme: 'default',
            mode: 'create', // create or edit
            data: {}, // Initial data for edit mode
            layout: { columns: 1 },
            ...config
        };

        this.schema = {
            fields: this.config.fields || []
        };
        
        this.fields = {}; // Store instantiated field objects
        
        this.pluginManager = new PluginManager();
        this.validator = Validator; // Expose validator instance
        
        // Hooks
        this.hooks = {
            onInit: config.onInit || function(){},
            beforeRender: config.beforeRender || function(){},
            afterRender: config.afterRender || function(){},
            beforeValidate: config.beforeValidate || function(){},
            afterValidate: config.afterValidate || function(){},
            beforeSubmit: config.beforeSubmit || function(){},
            afterSubmit: config.afterSubmit || function(){},
            onSuccess: config.onSuccess || function(){},
            onError: config.onError || function(){},
            onChange: config.onChange || function(){},
            onAutosave: config.onAutosave || function(){},
            beforeDestroy: config.beforeDestroy || function(){}
        };

        this.autosaveTimer = null;
        this.lastSavedDataStr = null;

        this.initPromise = this.init();
    }

    static create(selector, config) {
        return new FormAt(selector, config);
    }

    static use(plugin) {
        if (!this.globalPlugins) this.globalPlugins = [];
        this.globalPlugins.push(plugin);
    }

    static get globalPlugins() {
        return this._globalPlugins || [];
    }
    
    static set globalPlugins(val) {
        this._globalPlugins = val;
    }

    async init() {
        FormAt.globalPlugins.forEach(plugin => this.pluginManager.use(plugin));

        await this.pluginManager.executeHook('onInit', this);
        await this.hooks.onInit(this);

        await this.pluginManager.executeHook('beforeRender', this);
        await this.hooks.beforeRender(this);

        this.render();

        await this.initializeDependencies();

        await this.pluginManager.executeHook('afterRender', this);
        await this.hooks.afterRender(this);
    }

    render() {
        this.container.innerHTML = '';
        this.container.classList.add('format-container');
        if (this.config.theme) {
            this.container.classList.add(`format-theme-${this.config.theme}`);
        }

        this.formElement = createElement('form', {
            className: 'format-form',
            on: {
                submit: this.handleSubmit.bind(this)
            }
        });

        if (this.config.layout && this.config.layout.columns) {
            this.formElement.style.setProperty('--format-columns', this.config.layout.columns);
        }

        if (this.config.tabs && this.config.tabs.length > 0) {
            this.renderTabs(this.config.tabs, this.formElement);
        } else {
            this.renderFields(this.schema.fields, this.formElement);
        }

        if (this.config.mode !== 'view') {
            const submitBtnWrapper = createElement('div', { className: 'format-field-wrapper format-submit-wrapper' });
            submitBtnWrapper.style.gridColumn = '1 / -1';

            this.submitButton = createElement('button', {
                type: 'submit',
                className: 'format-btn format-btn-primary',
                text: this.config.mode === 'edit' ? 'Update' : 'Submit'
            });
            
            submitBtnWrapper.appendChild(this.submitButton);

            this.autosaveStatusEl = createElement('span', { className: 'format-autosave-status' });
            submitBtnWrapper.appendChild(this.autosaveStatusEl);

            this.formElement.appendChild(submitBtnWrapper);
        }

        this.container.appendChild(this.formElement);

        // Evaluate initial states
        this.evaluateComputed();
        this.evaluateConditions();
        this.initAutosave();
        
        this.trigger('init', this);
    }

    renderTabs(tabs, parentElement) {
        this.activeTab = 0;
        const tabsNav = createElement('div', { className: 'format-tabs-nav', role: 'tablist' });
        const tabsContent = createElement('div', { className: 'format-tabs-content' });

        tabs.forEach((tabConfig, index) => {
            const tabBtn = createElement('button', {
                type: 'button',
                className: `format-tab-btn ${index === 0 ? 'active' : ''}`,
                role: 'tab',
                text: tabConfig.title,
                on: {
                    click: () => this.switchTab(index, tabsNav, tabsContent)
                }
            });
            tabsNav.appendChild(tabBtn);

            const pane = createElement('div', {
                className: `format-tab-pane ${index === 0 ? 'active' : ''}`,
                role: 'tabpanel',
                id: `format-tabpane-${index}`
            });
            
            // Map tab config schema properly
            this.renderFields(tabConfig.fields || [], pane);
            tabsContent.appendChild(pane);
        });

        parentElement.appendChild(tabsNav);
        parentElement.appendChild(tabsContent);
    }

    switchTab(index, tabsNav, tabsContent) {
        this.activeTab = index;
        
        Array.from(tabsNav.children).forEach((btn, i) => {
            if (i === index) btn.classList.add('active');
            else btn.classList.remove('active');
        });

        Array.from(tabsContent.children).forEach((pane, i) => {
            if (i === index) pane.classList.add('active');
            else pane.classList.remove('active');
        });
        
        this.trigger('tab:change', { index });
    }

    renderFields(fields, parentElement) {
        fields.forEach(fieldConfig => {
            // Permission check
            if (fieldConfig.permission) {
                const userPerms = this.config.permissions || [];
                const hasPerm = userPerms.includes(fieldConfig.permission);
                
                if (!hasPerm) {
                    if (fieldConfig.permissionAction === 'readonly') {
                        fieldConfig.readonly = true;
                    } else {
                        // Skip rendering and instantiation entirely
                        return;
                    }
                }
            }

            if (fieldConfig.type === 'section') {
                this.renderSection(fieldConfig, parentElement);
            } else {
                this.renderField(fieldConfig, parentElement);
            }
        });
    }

    renderSection(sectionConfig, parentElement) {
        const sectionEl = createElement('fieldset', { className: 'format-section' });
        
        if (sectionConfig.title) {
            const legend = createElement('legend', { className: 'format-section-title', text: sectionConfig.title });
            sectionEl.appendChild(legend);
        }

        const sectionBody = createElement('div', { className: 'format-section-body' });
        if (sectionConfig.layout && sectionConfig.layout.columns) {
            sectionBody.style.setProperty('--format-columns', sectionConfig.layout.columns);
        }

        if (sectionConfig.fields) {
            this.renderFields(sectionConfig.fields, sectionBody);
        }

        sectionEl.appendChild(sectionBody);
        parentElement.appendChild(sectionEl);
    }

    renderField(fieldConfig, parentElement) {
        const FieldClass = FieldRegistry.get(fieldConfig.type);
        if (!FieldClass) {
            console.error(`Field type ${fieldConfig.type} not registered`);
            return;
        }

        let initialValue = fieldConfig.value !== undefined ? fieldConfig.value : null;
        if ((this.config.mode === 'edit' || this.config.mode === 'view') && this.config.data && fieldConfig.name in this.config.data) {
            initialValue = this.config.data[fieldConfig.name];
        }

        const fieldInstance = new FieldClass(fieldConfig, initialValue, this);
        this.fields[fieldConfig.name] = fieldInstance;

        const fieldEl = fieldInstance.render();
        
        if (fieldConfig.width) {
            fieldEl.style.width = fieldConfig.width;
        }

        parentElement.appendChild(fieldEl);
    }

    addField(fieldConfig, insertAfterName = null, tabIndex = null) {
        if (!this.schema.fields.find(f => f.name === fieldConfig.name)) {
            this.schema.fields.push(fieldConfig);
        }
        
        let targetParent = this.formElement;
        
        if (this.config.tabs && tabIndex !== null) {
            const pane = this.container.querySelector(`#format-tabpane-${tabIndex}`);
            if (pane) {
                targetParent = pane;
                if (!this.config.tabs[tabIndex].fields) this.config.tabs[tabIndex].fields = [];
                this.config.tabs[tabIndex].fields.push(fieldConfig);
            }
        }
        
        const FieldClass = FieldRegistry.get(fieldConfig.type);
        if (!FieldClass) {
            console.error(`Field type ${fieldConfig.type} not registered`);
            return;
        }

        let initialValue = fieldConfig.value !== undefined ? fieldConfig.value : null;
        if ((this.config.mode === 'edit' || this.config.mode === 'view') && this.config.data && fieldConfig.name in this.config.data) {
            initialValue = this.config.data[fieldConfig.name];
        }

        const fieldInstance = new FieldClass(fieldConfig, initialValue, this);
        this.fields[fieldConfig.name] = fieldInstance;

        const fieldEl = fieldInstance.render();
        
        if (fieldConfig.width) {
            fieldEl.style.width = fieldConfig.width;
        }

        if (insertAfterName && this.fields[insertAfterName] && this.fields[insertAfterName].wrapper) {
            this.fields[insertAfterName].wrapper.after(fieldEl);
        } else {
            const submitWrapper = targetParent.querySelector('.format-submit-wrapper');
            if (submitWrapper) {
                targetParent.insertBefore(fieldEl, submitWrapper);
            } else {
                targetParent.appendChild(fieldEl);
            }
        }

        this.evaluateComputed();
        this.evaluateConditions();
        this.trigger('field:added', { field: fieldInstance });
        
        return fieldInstance;
    }

    removeField(name) {
        const fieldInstance = this.fields[name];
        if (!fieldInstance) return;

        if (typeof fieldInstance.destroy === 'function') {
            fieldInstance.destroy();
        }
        
        if (fieldInstance.wrapper) {
            fieldInstance.wrapper.remove();
        }

        delete this.fields[name];
        
        this.schema.fields = this.schema.fields.filter(f => f.name !== name);
        
        if (this.config.tabs) {
            this.config.tabs.forEach(tab => {
                if (tab.fields) {
                    tab.fields = tab.fields.filter(f => f.name !== name);
                }
            });
        }

        this.evaluateComputed();
        this.evaluateConditions();
        this.trigger('field:removed', { name });
    }

    async getFormData() {
        const formData = new FormData();
        const dataObj = {};

        for (const [name, fieldInstance] of Object.entries(this.fields)) {
            if (!fieldInstance.isVisible()) continue; // Skip hidden conditional fields

            const value = fieldInstance.getValue();
            dataObj[name] = value;
            
            if (value instanceof File) {
                formData.append(name, value);
            } else if (value instanceof FileList || Array.isArray(value)) {
                value.forEach(item => {
                    formData.append(`${name}[]`, item);
                });
            } else if (value !== null && value !== undefined) {
                formData.append(name, value);
            }
        }

        return { formData, dataObj };
    }

    async handleSubmit(e) {
        e.preventDefault();
        this.clearErrors();

        const { formData, dataObj } = await this.getFormData();

        await this.pluginManager.executeHook('beforeValidate', this, dataObj);
        await this.hooks.beforeValidate(this, dataObj);

        let { isValid, errors } = await this.validator.validateForm(this.schema, dataObj);
        
        if (this.config.tabs) {
            for (const tab of this.config.tabs) {
                const tabRes = await this.validator.validateForm({ fields: tab.fields || [] }, dataObj);
                if (!tabRes.isValid) {
                    isValid = false;
                    Object.assign(errors, tabRes.errors);
                }
            }
        }

        const validationResult = { isValid, errors };
        
        await this.pluginManager.executeHook('afterValidate', this, validationResult);
        await this.hooks.afterValidate(this, validationResult);

        if (!validationResult.isValid) {
            this.showErrors(validationResult.errors);
            this.hooks.onError(validationResult.errors);
            this.trigger('validation:failed', validationResult.errors);
            return;
        }

        const continueSubmit = await this.hooks.beforeSubmit(formData, dataObj);
        await this.pluginManager.executeHook('beforeSubmit', this, formData, dataObj);

        if (continueSubmit === false) return;

        this.setLoading(true);
        this.trigger('submit', { formData, dataObj });

        try {
            if (this.config.endpoint) {
                const responseData = await submitForm(this.config.endpoint, this.config.method, formData);
                await this.pluginManager.executeHook('onSuccess', responseData);
                await this.hooks.onSuccess(responseData);
                this.trigger('success', responseData);
                this.lastSavedDataStr = JSON.stringify(dataObj);
            } else {
                this.hooks.onSuccess(dataObj);
                this.trigger('success', dataObj);
            }
        } catch (error) {
            console.error("Form submission error:", error);
            await this.pluginManager.executeHook('onError', error);
            await this.hooks.onError(error);
            this.trigger('error', error);
        } finally {
            this.setLoading(false);
        }
    }

    showErrors(errors) {
        for (const [fieldName, fieldErrors] of Object.entries(errors)) {
            if (this.fields[fieldName]) {
                this.fields[fieldName].showError(fieldErrors[0]);
            } else if (fieldName.includes('[')) {
                // Nested errors for RepeaterField
                const baseName = fieldName.substring(0, fieldName.indexOf('['));
                if (this.fields[baseName] && typeof this.fields[baseName].showNestedError === 'function') {
                    this.fields[baseName].showNestedError(fieldName, fieldErrors[0]);
                }
            }
        }
    }

    clearErrors() {
        for (const fieldInstance of Object.values(this.fields)) {
            fieldInstance.clearError();
        }
    }

    setLoading(isLoading) {
        if (!this.submitButton) return;
        
        if (isLoading) {
            this.submitButton.disabled = true;
            this.submitButton.classList.add('format-loading');
            this.submitButton.setAttribute('aria-busy', 'true');
            this.submitButton.dataset.originalText = this.submitButton.textContent;
            this.submitButton.textContent = 'Processing...';
        } else {
            this.submitButton.disabled = false;
            this.submitButton.classList.remove('format-loading');
            this.submitButton.setAttribute('aria-busy', 'false');
            this.submitButton.textContent = this.submitButton.dataset.originalText || 'Submit';
        }
    }

    triggerChange(fieldName, value) {
        this.evaluateComputed();
        this.evaluateConditions();
        this.evaluateDependencies(fieldName, value);
        this.hooks.onChange(fieldName, value);
        this.trigger('field:change', { name: fieldName, value });
    }

    evaluateComputed() {
        const dataObj = {};
        for (const [name, fieldInstance] of Object.entries(this.fields)) {
            dataObj[name] = fieldInstance.getValue();
        }

        for (const [name, fieldInstance] of Object.entries(this.fields)) {
            if (typeof fieldInstance.config.computed === 'function') {
                try {
                    const result = fieldInstance.config.computed(dataObj);
                    if (fieldInstance.getValue() !== result) {
                        fieldInstance.setValue(result);
                        if (fieldInstance.inputEl) {
                            fieldInstance.inputEl.setAttribute('readonly', 'true');
                            fieldInstance.inputEl.style.backgroundColor = '#e5e7eb'; // Visual indicator of readonly
                        }
                    }
                } catch(e) {
                    console.error(`Error computing value for ${name}`, e);
                }
            }
        }
    }

    evaluateDependencies(changedFieldName, newValue) {
        for (const [name, fieldInstance] of Object.entries(this.fields)) {
            if (fieldInstance.config.dependsOn === changedFieldName) {
                if (typeof fieldInstance.fetchDependentOptions === 'function') {
                    fieldInstance.fetchDependentOptions(newValue, false);
                }
            }
        }
    }

    async initializeDependencies() {
        const promises = [];
        for (const [name, fieldInstance] of Object.entries(this.fields)) {
            if (fieldInstance.config.dependsOn && typeof fieldInstance.fetchDependentOptions === 'function') {
                const targetField = this.fields[fieldInstance.config.dependsOn];
                if (targetField) {
                    const initialTargetValue = targetField.getValue();
                    if (initialTargetValue) {
                        promises.push(fieldInstance.fetchDependentOptions(initialTargetValue, true));
                    } else if (!fieldInstance.config.options || fieldInstance.config.options.length === 0) {
                        // Reset if no initial value
                        if (typeof fieldInstance.updateOptions === 'function') {
                            fieldInstance.updateOptions([], true);
                        }
                    }
                }
            }
        }
        await Promise.all(promises);
    }

    evaluateConditions() {
        for (const [name, fieldInstance] of Object.entries(this.fields)) {
            if (fieldInstance.config.showWhen) {
                const condition = fieldInstance.config.showWhen;
                const targetField = this.fields[condition.field];
                
                if (targetField) {
                    let targetValue = targetField.getValue();
                    let targetValues = [];
                    
                    if (targetValue !== null && targetValue !== undefined) {
                        targetValues = Array.isArray(targetValue) ? targetValue.map(String) : [String(targetValue)];
                    }

                    let shouldShow = false;

                    if ('equals' in condition) {
                        shouldShow = targetValues.includes(String(condition.equals));
                    } else if ('notEquals' in condition) {
                        shouldShow = !targetValues.includes(String(condition.notEquals));
                    } else if ('in' in condition && Array.isArray(condition.in)) {
                        const inValues = condition.in.map(String);
                        shouldShow = targetValues.some(val => inValues.includes(val));
                    }

                    if (shouldShow) {
                        fieldInstance.show();
                    } else {
                        fieldInstance.hide();
                    }
                }
            }
        }
    }

    getVisibleSchema(fields = this.schema.fields) {
        return fields.map(f => {
            if (f.type === 'section') {
                return { ...f, fields: this.getVisibleSchema(f.fields) };
            }
            if (f.name && this.fields[f.name] && !this.fields[f.name].isVisible()) {
                return null;
            }
            return f;
        }).filter(f => f !== null);
    }

    isDirty() {
        for (const fieldInstance of Object.values(this.fields)) {
            if (fieldInstance.isDirty()) {
                return true;
            }
        }
        return false;
    }

    initAutosave() {
        if (this.config.autosave && this.config.autosave.enabled && this.config.mode !== 'view') {
            const interval = this.config.autosave.interval || 30000; // 30 seconds default
            this.autosaveTimer = setInterval(() => this.performAutosave(), interval);
        }
    }

    async performAutosave() {
        if (!this.isDirty()) return; // Don't autosave if no changes
        
        const { formData, dataObj } = await this.getFormData();
        const currentDataStr = JSON.stringify(dataObj);
        
        if (this.lastSavedDataStr === currentDataStr) return; // Prevent duplicate saves

        if (this.autosaveStatusEl) {
            this.autosaveStatusEl.textContent = 'Saving draft...';
            this.autosaveStatusEl.classList.add('format-autosaving');
        }

        try {
            const endpoint = this.config.autosave.endpoint || this.config.endpoint;
            if (endpoint) {
                // Background save, no validation! Drafts can be partial.
                await submitForm(endpoint, this.config.autosave.method || 'POST', formData);
            }
            
            this.hooks.onAutosave(formData, dataObj);
            this.lastSavedDataStr = currentDataStr;

            if (this.autosaveStatusEl) {
                this.autosaveStatusEl.textContent = 'Saved';
                this.autosaveStatusEl.classList.remove('format-autosaving');
                setTimeout(() => {
                    if (this.autosaveStatusEl.textContent === 'Saved') {
                        this.autosaveStatusEl.textContent = '';
                    }
                }, 3000);
            }
        } catch (err) {
            console.error('Autosave failed:', err);
            if (this.autosaveStatusEl) {
                this.autosaveStatusEl.textContent = 'Failed to save draft';
                this.autosaveStatusEl.classList.remove('format-autosaving');
            }
        }
    }

    async reset() {
        for (const field of Object.values(this.fields)) {
            if (typeof field.reset === 'function') {
                field.reset();
            }
        }
        
        if (this.globalErrorEl) {
            this.globalErrorEl.style.display = 'none';
            this.globalErrorEl.textContent = '';
        }

        this.evaluateComputed();
        this.evaluateConditions();

        this.trigger('reset', this);
    }

    async destroy() {
        if (this.autosaveTimer) {
            clearInterval(this.autosaveTimer);
        }

        await this.pluginManager.executeHook('beforeDestroy', this);
        await this.hooks.beforeDestroy(this);
        
        for (const field of Object.values(this.fields)) {
            if (typeof field.destroy === 'function') {
                field.destroy();
            }
        }
        
        if (this.container) {
            this.container.innerHTML = '';
            this.container.classList.remove('format-container');
            if (this.config.theme) {
                this.container.classList.remove(`format-theme-${this.config.theme}`);
            }
        }
        this.fields = {};
    }
}

FormAt.FieldRegistry = FieldRegistry;
FormAt.Validator = Validator;

export default FormAt;
