/**
 * Validation Engine
 */
class Validator {
    constructor() {
        this.rules = new Map();
        this.abortControllers = new Map();
        this.registerDefaultRules();
    }

    register(name, validatorFn, defaultMessage) {
        this.rules.set(name, { fn: validatorFn, message: defaultMessage });
    }

    registerDefaultRules() {
        this.register('required', (value) => {
            if (Array.isArray(value)) return value.length > 0;
            if (value instanceof File) return true;
            if (value instanceof FileList) return value.length > 0;
            return value !== null && value !== undefined && String(value).trim() !== '';
        }, 'This field is required.');

        this.register('email', (value) => {
            if (!value) return true; // Optional by default, use 'required' if needed
            const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            return re.test(String(value).toLowerCase());
        }, 'Please enter a valid email address.');

        this.register('min', (value, param) => {
            if (!value) return true;
            if (!isNaN(value)) return Number(value) >= Number(param);
            return String(value).length >= Number(param);
        }, 'Minimum value/length is {param}.');

        this.register('max', (value, param) => {
            if (!value) return true;
            if (!isNaN(value)) return Number(value) <= Number(param);
            return String(value).length <= Number(param);
        }, 'Maximum value/length is {param}.');

        this.register('minLength', (value, param) => {
            if (!value) return true;
            return String(value).length >= Number(param);
        }, 'Minimum length is {param}.');

        this.register('maxLength', (value, param) => {
            if (!value) return true;
            return String(value).length <= Number(param);
        }, 'Maximum length is {param}.');

        this.register('regex', (value, param) => {
            if (!value) return true;
            // simple regex string evaluation without flags for basic usage
            const re = new RegExp(param);
            return re.test(String(value));
        }, 'Invalid format.');
        
        // File specific rules
        this.register('fileSize', (value, param) => {
             // param could be like 5MB, 2MB, 500KB
             if (!value) return true;
             
             const parseSize = (sizeStr) => {
                 const units = { 'KB': 1024, 'MB': 1024 * 1024, 'GB': 1024 * 1024 * 1024 };
                 const match = String(sizeStr).match(/^([\d.]+)([KMG]B)$/i);
                 if (match) {
                     return parseFloat(match[1]) * units[match[2].toUpperCase()];
                 }
                 return parseFloat(sizeStr); // bytes
             };

             const maxSize = parseSize(param);
             let files = [];
             if (value instanceof FileList) files = Array.from(value);
             else if (value instanceof File) files = [value];
             else if (Array.isArray(value)) files = value;
             
             for (let file of files) {
                 if (file.size > maxSize) return false;
             }
             return true;
        }, 'File size must not exceed {param}.');
        
        this.register('fileType', (value, param) => {
             if (!value) return true;
             const allowedTypes = param.split(',').map(s => s.trim().toLowerCase());
             
             let files = [];
             if (value instanceof FileList) files = Array.from(value);
             else if (value instanceof File) files = [value];
             else if (Array.isArray(value)) files = value;
             
             for (let file of files) {
                 const ext = file.name.split('.').pop().toLowerCase();
                 if (!allowedTypes.includes(ext) && !allowedTypes.includes(file.type)) {
                     return false;
                 }
             }
             return true;
        }, 'Allowed file types: {param}.');
    }

    async validateField(fieldConfig, value) {
        let errors = [];
        const rulesToApply = fieldConfig.rules || [];

        for (let ruleDef of rulesToApply) {
            let ruleName = ruleDef;
            let param = null;

            if (typeof ruleDef === 'object') {
                if (ruleDef.async) {
                    if (!value) continue; // Skip async check if empty, 'required' rule handles empty checks
                    
                    try {
                        const fieldName = fieldConfig.name;
                        if (this.abortControllers.has(fieldName)) {
                            this.abortControllers.get(fieldName).abort();
                        }
                        const controller = new AbortController();
                        this.abortControllers.set(fieldName, controller);

                        let endpoint = ruleDef.async.replace('{value}', encodeURIComponent(value));
                        if (!ruleDef.async.includes('{value}')) {
                            const separator = endpoint.includes('?') ? '&' : '?';
                            endpoint += `${separator}value=${encodeURIComponent(value)}`;
                        }

                        const res = await fetch(endpoint, { signal: controller.signal });
                        const data = await res.json();
                        
                        if (!res.ok || data.valid === false) {
                            errors.push(data.message || fieldConfig.messages?.async || 'Validation failed on server.');
                            break;
                        }
                    } catch(e) {
                        if (e.name === 'AbortError') {
                            // A newer request has started for this field, ignore this one.
                            return [];
                        }
                        console.error("Async validation failed", e);
                        errors.push('Failed to reach validation server.');
                        break;
                    }
                }
                continue;
            }

            if (ruleDef.includes(':')) {
                const parts = ruleDef.split(':');
                ruleName = parts[0];
                param = parts.slice(1).join(':'); // Rejoin in case param contains ':'
            }

            if (this.rules.has(ruleName)) {
                const rule = this.rules.get(ruleName);
                try {
                    const isValid = await rule.fn(value, param);
                    if (!isValid) {
                        let msg = fieldConfig.messages && fieldConfig.messages[ruleName] 
                                    ? fieldConfig.messages[ruleName] 
                                    : rule.message;
                        msg = msg.replace('{param}', param);
                        errors.push(msg);
                        break; // Fail fast on first error
                    }
                } catch(e) {
                    console.error(`Error executing validation rule ${ruleName}:`, e);
                }
            } else {
                console.warn(`Validation rule "${ruleName}" is not registered.`);
            }
        }
        
        // Also check custom field validation if exists
        if (errors.length === 0 && fieldConfig.customValidation && typeof fieldConfig.customValidation === 'function') {
            const customResult = await fieldConfig.customValidation(value);
            if (customResult !== true) {
                errors.push(typeof customResult === 'string' ? customResult : 'Invalid field value.');
            }
        }

        return errors;
    }

    async validateForm(schema, formDataObject) {
        let formErrors = {};
        let isValid = true;

        const traverseFields = async (fields) => {
            for (let fieldConfig of fields) {
                if (fieldConfig.type === 'section') {
                    if (fieldConfig.fields) {
                        await traverseFields(fieldConfig.fields);
                    }
                } else if (fieldConfig.type === 'repeater') {
                    const value = formDataObject[fieldConfig.name];
                    const repeaterValues = Array.isArray(value) ? value : [];
                    
                    // Validate children
                    for (let i = 0; i < repeaterValues.length; i++) {
                        const rowValueObj = repeaterValues[i] || {};
                        for (let subField of fieldConfig.fields || []) {
                            const errors = await this.validateField(subField, rowValueObj[subField.name]);
                            if (errors.length > 0) {
                                formErrors[`${fieldConfig.name}[${i}].${subField.name}`] = errors;
                                isValid = false;
                            }
                        }
                    }

                    // Validate parent (the repeater itself)
                    const errors = await this.validateField(fieldConfig, value);
                    if (errors.length > 0) {
                        formErrors[fieldConfig.name] = errors;
                        isValid = false;
                    }

                } else if (fieldConfig.name) {
                    const value = formDataObject[fieldConfig.name];
                    const errors = await this.validateField(fieldConfig, value);
                    if (errors.length > 0) {
                        formErrors[fieldConfig.name] = errors;
                        isValid = false;
                    }
                }
            }
        };

        await traverseFields(schema.fields || []);

        return { isValid, errors: formErrors };
    }
}

// Export singleton
const validatorInstance = new Validator();
export default validatorInstance;
