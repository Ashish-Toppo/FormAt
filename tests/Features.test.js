import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import FormAt from '../src/index.js';

describe('Enterprise Features', () => {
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

    describe('Computed Fields', () => {
        it('calculates automatically on load and change', async () => {
            const form = FormAt.create('#form-container', {
                data: { qty: 2, price: 50 },
                mode: 'edit',
                fields: [
                    { type: 'number', name: 'qty' },
                    { type: 'number', name: 'price' },
                    {
                        type: 'text',
                        name: 'total',
                        computed: (data) => (Number(data.qty) || 0) * (Number(data.price) || 0)
                    }
                ]
            });
            await form.initPromise;

            const totalInput = container.querySelector('input[name="total"]');
            expect(totalInput.value).toBe('100');
            expect(totalInput.getAttribute('readonly')).toBe('true');

            // Simulate user changing qty
            const qtyInput = container.querySelector('input[name="qty"]');
            qtyInput.value = 3;
            form.fields['qty'].onChange({ target: qtyInput });

            expect(totalInput.value).toBe('150');
        });
    });

    describe('IAM Permissions', () => {
        it('hides fields if user lacks permission', async () => {
            const form = FormAt.create('#form-container', {
                permissions: ['user.view'], // User only has view
                fields: [
                    { type: 'text', name: 'publicField' },
                    { 
                        type: 'text', 
                        name: 'secretField', 
                        permission: 'admin.view'
                    }
                ]
            });
            await form.initPromise;

            expect(container.querySelector('input[name="publicField"]')).not.toBeNull();
            expect(container.querySelector('input[name="secretField"]')).toBeNull();
            
            // Should not exist in instance dictionary
            expect(form.fields['secretField']).toBeUndefined();
        });

        it('makes field readonly if permissionAction is readonly', async () => {
            const form = FormAt.create('#form-container', {
                permissions: ['user.view'],
                fields: [
                    { 
                        type: 'text', 
                        name: 'salary', 
                        permission: 'admin.edit',
                        permissionAction: 'readonly'
                    }
                ]
            });
            await form.initPromise;

            const input = container.querySelector('input[name="salary"]');
            expect(input).not.toBeNull();
            expect(input.getAttribute('readonly')).toBe('true');
        });
    });

    describe('Conditional Logic', () => {
        it('shows or hides elements based on state using equals', async () => {
            const form = FormAt.create('#form-container', {
                data: { show: 'no' },
                mode: 'edit',
                fields: [
                    { type: 'text', name: 'show' },
                    { 
                        type: 'text', 
                        name: 'conditional', 
                        showWhen: { field: 'show', equals: 'yes' }
                    }
                ]
            });
            await form.initPromise;

            const condWrapper = container.querySelector('.format-field-text:nth-child(2)');
            expect(condWrapper.style.display).toBe('none');

            const showInput = container.querySelector('input[name="show"]');
            showInput.value = 'yes';
            form.fields['show'].onChange({ target: showInput });

            expect(condWrapper.style.display).not.toBe('none');
        });

        it('evaluates notEquals and in operators for conditional logic', async () => {
            const form = FormAt.create('#form-container', {
                data: { state: 'draft' },
                mode: 'edit',
                fields: [
                    { type: 'text', name: 'state' },
                    { 
                        type: 'text', 
                        name: 'rejectReason', 
                        showWhen: { field: 'state', notEquals: 'draft' }
                    },
                    { 
                        type: 'text', 
                        name: 'manager', 
                        showWhen: { field: 'state', in: ['review', 'approved'] }
                    }
                ]
            });
            await form.initPromise;

            const rejectWrapper = container.querySelector('.format-field-text:nth-child(2)');
            const managerWrapper = container.querySelector('.format-field-text:nth-child(3)');
            
            // Both hidden initially because state == draft
            expect(rejectWrapper.style.display).toBe('none');
            expect(managerWrapper.style.display).toBe('none');

            // state = review
            const showInput = container.querySelector('input[name="state"]');
            showInput.value = 'review';
            form.fields['state'].onChange({ target: showInput });

            expect(rejectWrapper.style.display).not.toBe('none'); // review != draft
            expect(managerWrapper.style.display).not.toBe('none'); // review in ['review', 'approved']
        });
    });

    describe('Autosave', () => {
        it('respects isDirty state before autosaving', async () => {
            vi.useFakeTimers();
            
            const autosaveMock = vi.fn();

            const form = FormAt.create('#form-container', {
                autosave: { enabled: true, interval: 1000 },
                onAutosave: autosaveMock,
                fields: [{ type: 'text', name: 'title' }]
            });
            await form.initPromise;

            // Fast forward 1 second
            await vi.advanceTimersByTimeAsync(1100);
            
            // Should NOT have autosaved because form is NOT dirty
            expect(autosaveMock).not.toHaveBeenCalled();

            // Make dirty
            const input = container.querySelector('input[name="title"]');
            input.value = 'hello';
            form.fields['title'].onChange({ target: input });

            // Fast forward 1 second
            await vi.advanceTimersByTimeAsync(1100);
            
            // Now it SHOULD have called autosave
            expect(autosaveMock).toHaveBeenCalled();
            
            vi.useRealTimers();
        });
    });
});
