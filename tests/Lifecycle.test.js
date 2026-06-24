import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import FormAt from '../src/index.js';

describe('Lifecycle & Core Architecture', () => {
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

    it('executes hooks in the precise lifecycle order', async () => {
        const sequence = [];
        
        const form = FormAt.create('#form-container', {
            fields: [{ type: 'text', name: 'title' }],
            onInit: () => sequence.push('onInit'),
            beforeRender: () => sequence.push('beforeRender'),
            afterRender: () => sequence.push('afterRender'),
            beforeSubmit: () => { sequence.push('beforeSubmit'); return false; } // Cancel submit
        });
        
        await form.initPromise;
        expect(sequence).toEqual(['onInit', 'beforeRender', 'afterRender']);

        // Trigger manual submit
        const e = new Event('submit', { cancelable: true });
        await form.handleSubmit(e);

        expect(sequence).toContain('beforeSubmit');
    });

    it('submits form successfully and structures FormData', async () => {
        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            headers: { get: () => 'application/json' },
            json: async () => ({ status: 'success' })
        });

        const successMock = vi.fn();

        const form = FormAt.create('#form-container', {
            endpoint: '/api/submit',
            fields: [{ type: 'text', name: 'title' }],
            data: { title: 'Test Title' },
            mode: 'edit',
            onSuccess: successMock
        });
        await form.initPromise;

        // Trigger manual submit
        const e = new Event('submit', { cancelable: true });
        await form.handleSubmit(e);

        expect(global.fetch).toHaveBeenCalled();
        const fetchArgs = global.fetch.mock.calls[0];
        expect(fetchArgs[0]).toBe('/api/submit');
        expect(fetchArgs[1].method).toBe('POST');
        
        // Ensure success callback fired
        expect(successMock).toHaveBeenCalled();
        const successData = successMock.mock.calls[0][0];
        expect(successData.status).toBe('success');
    });

    it('safely destroys form and memory references', async () => {
        const destroyMock = vi.fn();
        
        const form = FormAt.create('#form-container', {
            autosave: { enabled: true, interval: 30000 },
            fields: [{ type: 'text', name: 'title' }],
            beforeDestroy: destroyMock
        });
        await form.initPromise;

        // Form elements should be in DOM
        expect(container.querySelector('form')).not.toBeNull();
        expect(form.autosaveTimer).not.toBeNull();

        await form.destroy();

        expect(destroyMock).toHaveBeenCalled();
        expect(container.querySelector('form')).toBeNull(); // Empty innerHTML
    });

    it('cleans up FileField object URLs on destroy to prevent memory leaks', async () => {
        global.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
        global.URL.revokeObjectURL = vi.fn();

        const form = FormAt.create('#form-container', {
            fields: [{ type: 'file', name: 'docs', multiple: true }]
        });
        await form.initPromise;

        const fileField = form.fields['docs'];
        
        // Mock an image file to trigger URL.createObjectURL
        const mockImg = new File(['binary'], 'photo.png', { type: 'image/png' });
        fileField.processFiles([mockImg]);

        expect(global.URL.createObjectURL).toHaveBeenCalledWith(mockImg);

        await form.destroy();

        expect(global.URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
    });
});
