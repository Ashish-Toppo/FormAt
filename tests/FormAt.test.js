import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import FormAt from '../src/index.js';
import TextField from '../src/fields/TextField.js';

describe('FormAt Controller', () => {
    let container;

    beforeEach(() => {
        container = document.createElement('div');
        container.id = 'form-container';
        document.body.appendChild(container);
    });

    afterEach(() => {
        if (container) {
            container.remove();
        }
        if (window.currentForm) {
            window.currentForm.destroy();
            window.currentForm = null;
        }
    });

    it('initializes and renders fields into the DOM', async () => {
        const form = FormAt.create('#form-container', {
            fields: [
                { type: 'text', name: 'username', label: 'Username' }
            ]
        });
        await form.initPromise;

        expect(container.querySelector('.format-form')).not.toBeNull();
        expect(container.querySelector('input[name="username"]')).not.toBeNull();
        expect(container.querySelector('label').textContent).toContain('Username');
    });

    it('tracks dirty state correctly', async () => {
        const form = FormAt.create('#form-container', {
            data: { username: 'ashish' },
            mode: 'edit',
            fields: [{ type: 'text', name: 'username' }]
        });
        await form.initPromise;

        expect(form.isDirty()).toBe(false);

        // Simulate user typing
        const input = container.querySelector('input[name="username"]');
        input.value = 'ashish2';
        // Trigger the internal onChange which sets the value
        const event = new Event('input', { bubbles: true });
        input.dispatchEvent(event);
        
        // Since we bind to 'input' event in textfield:
        form.fields['username'].onChange({ target: input });

        expect(form.isDirty()).toBe(true);
    });

    it('retrieves accurate form data', async () => {
        const form = FormAt.create('#form-container', {
            data: { username: 'admin' },
            mode: 'edit',
            fields: [{ type: 'text', name: 'username' }]
        });
        await form.initPromise;

        const { dataObj } = await form.getFormData();
        expect(dataObj.username).toBe('admin');
    });

    it('renders view mode without inputs', async () => {
        const form = FormAt.create('#form-container', {
            mode: 'view',
            data: { username: 'viewer' },
            fields: [{ type: 'text', name: 'username', label: 'User' }]
        });
        await form.initPromise;

        // Should not have any inputs
        expect(container.querySelector('input')).toBeNull();
        // Should have text div
        const viewDiv = container.querySelector('.format-view-value');
        expect(viewDiv).not.toBeNull();
        expect(viewDiv.textContent).toBe('viewer');
    });

    it('resets form to initial values', async () => {
        const form = FormAt.create('#form-container', {
            data: { username: 'initial' },
            mode: 'edit',
            fields: [{ type: 'text', name: 'username' }]
        });
        await form.initPromise;

        const input = container.querySelector('input[name="username"]');
        input.value = 'changed';
        form.fields['username'].onChange({ target: input });

        expect(form.isDirty()).toBe(true);

        await form.reset();

        expect(form.isDirty()).toBe(false);
        expect(input.value).toBe('initial');
        expect(form.fields['username'].getValue()).toBe('initial');
    });

    it('dynamically adds and removes fields at runtime', async () => {
        const form = FormAt.create('#form-container', {
            fields: [{ type: 'text', name: 'baseField' }]
        });
        await form.initPromise;

        // Add Field
        const newField = form.addField({ type: 'text', name: 'dynamicField', value: 'Hello' });
        expect(newField).not.toBeNull();
        expect(form.fields['dynamicField']).toBeDefined();
        
        const { dataObj } = await form.getFormData();
        expect(dataObj.dynamicField).toBe('Hello');

        // Check DOM
        expect(container.querySelector('input[name="dynamicField"]')).not.toBeNull();

        // Remove Field
        form.removeField('dynamicField');
        expect(form.fields['dynamicField']).toBeUndefined();
        
        const { dataObj2 } = await form.getFormData();
        expect(dataObj2?.dynamicField).toBeUndefined();

        // Check DOM
        expect(container.querySelector('input[name="dynamicField"]')).toBeNull();
    });
});
