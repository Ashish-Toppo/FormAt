import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import FormAt from '../src/index.js';

describe('Individual Fields', () => {
    let container;

    beforeEach(() => {
        container = document.createElement('div');
        container.id = 'form-container';
        document.body.appendChild(container);
    });

    afterEach(() => {
        if (container) container.remove();
        if (window.currentForm) window.currentForm.destroy();
        vi.restoreAllMocks();
    });

    describe('SelectField', () => {
        it('renders static options correctly', async () => {
            const form = FormAt.create('#form-container', {
                fields: [
                    {
                        type: 'select',
                        name: 'role',
                        options: [
                            { value: 'admin', label: 'Admin' },
                            { value: 'user', label: 'User' }
                        ]
                    }
                ]
            });
            await form.initPromise;

            const select = container.querySelector('select[name="role"]');
            expect(select.options.length).toBe(2); 
            expect(select.options[0].value).toBe('admin');
            expect(select.options[0].text).toBe('Admin');
        });

        it('fetches dependent options async', async () => {
            global.fetch = vi.fn().mockResolvedValue({
                json: async () => [{ id: 'a', name: 'Option A' }]
            });

            const form = FormAt.create('#form-container', {
                fields: [
                    { type: 'text', name: 'parent' },
                    {
                        type: 'select',
                        name: 'child',
                        dependsOn: 'parent',
                        endpoint: '/api/get?p={value}',
                        valueKey: 'id',
                        labelKey: 'name'
                    }
                ]
            });
            await form.initPromise;

            const parentInput = container.querySelector('input[name="parent"]');
            const childSelect = container.querySelector('select[name="child"]');

            // Change parent
            parentInput.value = '123';
            form.fields['parent'].onChange({ target: parentInput });

            // Wait for fetch to complete and DOM to update
            await new Promise(r => setTimeout(r, 100));

            expect(global.fetch).toHaveBeenCalledWith('/api/get?p=123', expect.anything());
            expect(childSelect.disabled).toBe(false);
            expect(childSelect.options.length).toBe(1); // just Option A
            expect(childSelect.options[0].value).toBe('a');
            expect(childSelect.options[0].text).toBe('Option A');
        });
    });

    describe('FileField', () => {
        it('handles file arrays and generates preview DOM', async () => {
            const form = FormAt.create('#form-container', {
                fields: [{ type: 'file', name: 'docs', multiple: true }]
            });
            await form.initPromise;

            const fileField = form.fields['docs'];
            
            // Mock a file object
            const mockFile = new File(['hello'], 'hello.pdf', { type: 'application/pdf' });
            
            // Simulate dropping/selecting a file directly via internal method
            fileField.processFiles([mockFile]);

            const previews = container.querySelectorAll('.format-preview-item');
            expect(previews.length).toBe(1);
            expect(previews[0].textContent).toContain('hello.pdf');
        });
    });

    describe('EditorField', () => {
        it('falls back to textarea when WYSIWYG library is missing', async () => {
            // Delete window WYSIWYG globals if they exist to simulate fallback
            delete window.tinymce;
            
            const form = FormAt.create('#form-container', {
                fields: [{ type: 'editor', name: 'content', driver: 'tinymce' }]
            });
            await form.initPromise;

            // Since TinyMCE isn't in JSDOM, it should just be a textarea
            const textarea = container.querySelector('textarea[name="content"]');
            expect(textarea).not.toBeNull();
            expect(textarea.classList.contains('format-editor')).toBe(true);
        });
    });
});
