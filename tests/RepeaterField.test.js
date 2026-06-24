import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import FormAt from '../src/index.js';

describe('Repeater Fields', () => {
    let container;

    beforeEach(() => {
        container = document.createElement('div');
        container.id = 'form-container';
        document.body.appendChild(container);
    });

    afterEach(() => {
        if (container) container.remove();
        if (window.currentForm) window.currentForm.destroy();
    });

    it('renders correct number of minimum rows', async () => {
        const form = FormAt.create('#form-container', {
            fields: [
                {
                    type: 'repeater',
                    name: 'history',
                    minRows: 2,
                    fields: [
                        { type: 'text', name: 'company' }
                    ]
                }
            ]
        });
        await form.initPromise;

        // Should have 2 row containers
        const rows = container.querySelectorAll('.format-repeater-row');
        expect(rows.length).toBe(2);
    });

    it('adds and removes rows dynamically', async () => {
        const form = FormAt.create('#form-container', {
            fields: [
                {
                    type: 'repeater',
                    name: 'history',
                    minRows: 0,
                    fields: [
                        { type: 'text', name: 'company' }
                    ]
                }
            ]
        });
        await form.initPromise;

        const repeaterEl = container.querySelector('.format-repeater-container');
        expect(repeaterEl.querySelectorAll('.format-repeater-row').length).toBe(0);

        // Click Add button
        const addBtn = repeaterEl.querySelector('.format-repeater-add');
        addBtn.click();
        expect(repeaterEl.querySelectorAll('.format-repeater-row').length).toBe(1);

        // Click Remove button
        const removeBtn = repeaterEl.querySelector('.format-repeater-remove');
        removeBtn.click();
        expect(repeaterEl.querySelectorAll('.format-repeater-row').length).toBe(0);
    });

    it('nests data correctly on getFormData', async () => {
        const form = FormAt.create('#form-container', {
            data: {
                history: [
                    { company: 'Google', year: '2020' },
                    { company: 'Apple', year: '2022' }
                ]
            },
            mode: 'edit',
            fields: [
                {
                    type: 'repeater',
                    name: 'history',
                    fields: [
                        { type: 'text', name: 'company' },
                        { type: 'text', name: 'year' }
                    ]
                }
            ]
        });
        await form.initPromise;

        const { dataObj } = await form.getFormData();
        expect(dataObj.history).toBeInstanceOf(Array);
        expect(dataObj.history.length).toBe(2);
        expect(dataObj.history[0].company).toBe('Google');
        expect(dataObj.history[1].company).toBe('Apple');
    });

    it('routes validation errors down to specific nested inputs', async () => {
        const form = FormAt.create('#form-container', {
            data: {
                history: [
                    { company: '' } // Missing company
                ]
            },
            mode: 'edit',
            fields: [
                {
                    type: 'repeater',
                    name: 'history',
                    fields: [
                        { type: 'text', name: 'company', rules: ['required'] }
                    ]
                }
            ]
        });
        await form.initPromise;

        // Trigger manual validate
        const e = new Event('submit', { cancelable: true });
        await form.handleSubmit(e);

        // Verify the input has the error class
        const input = container.querySelector('input[name="history[0].company"]');
        expect(input.classList.contains('format-input-error')).toBe(true);
        expect(input.getAttribute('aria-invalid')).toBe('true');
    });
});
