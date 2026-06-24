import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import FormAt from '../src/index.js';

describe('Events API', () => {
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

    it('emits field:change events globally', async () => {
        const form = FormAt.create('#form-container', {
            fields: [{ type: 'text', name: 'username' }]
        });
        await form.initPromise;

        const spy = vi.fn();
        form.on('field:change', spy);

        const input = container.querySelector('input[name="username"]');
        input.value = 'ashish';
        form.fields['username'].onChange({ target: input });

        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith({ name: 'username', value: 'ashish' });
    });

    it('emits submit and success events', async () => {
        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            headers: { get: () => 'application/json' },
            json: async () => ({ id: 1 })
        });

        const form = FormAt.create('#form-container', {
            endpoint: '/api/test',
            fields: [{ type: 'text', name: 'username' }]
        });
        await form.initPromise;

        const submitSpy = vi.fn();
        const successSpy = vi.fn();

        form.on('submit', submitSpy);
        form.on('success', successSpy);

        const e = new Event('submit', { cancelable: true });
        await form.handleSubmit(e);

        expect(submitSpy).toHaveBeenCalledTimes(1);
        expect(submitSpy.mock.calls[0][0].dataObj).toEqual({ username: '' });

        expect(successSpy).toHaveBeenCalledTimes(1);
        expect(successSpy).toHaveBeenCalledWith({ id: 1 });
    });
});
