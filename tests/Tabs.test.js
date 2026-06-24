import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import FormAt from '../src/index.js';

describe('Tabs / Field Groups', () => {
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

    it('renders tabs and toggles visibility accurately', async () => {
        const form = FormAt.create('#form-container', {
            tabs: [
                {
                    title: 'Personal',
                    fields: [{ type: 'text', name: 'firstName' }]
                },
                {
                    title: 'Academic',
                    fields: [{ type: 'text', name: 'degree' }]
                }
            ]
        });
        await form.initPromise;

        const tabNavs = container.querySelectorAll('.format-tab-btn');
        const tabPanes = container.querySelectorAll('.format-tab-pane');

        expect(tabNavs.length).toBe(2);
        expect(tabPanes.length).toBe(2);

        // Tab 0 should be active initially
        expect(tabNavs[0].classList.contains('active')).toBe(true);
        expect(tabPanes[0].classList.contains('active')).toBe(true);

        expect(tabNavs[1].classList.contains('active')).toBe(false);
        expect(tabPanes[1].classList.contains('active')).toBe(false);

        // Click second tab
        tabNavs[1].click();

        expect(tabNavs[0].classList.contains('active')).toBe(false);
        expect(tabPanes[0].classList.contains('active')).toBe(false);

        expect(tabNavs[1].classList.contains('active')).toBe(true);
        expect(tabPanes[1].classList.contains('active')).toBe(true);
    });

    it('collects data from all tabs including inactive ones', async () => {
        const form = FormAt.create('#form-container', {
            data: { firstName: 'Ashish', degree: 'BTech' },
            mode: 'edit',
            tabs: [
                { title: 'Personal', fields: [{ type: 'text', name: 'firstName' }] },
                { title: 'Academic', fields: [{ type: 'text', name: 'degree' }] }
            ]
        });
        await form.initPromise;

        const { dataObj } = await form.getFormData();
        expect(dataObj.firstName).toBe('Ashish');
        expect(dataObj.degree).toBe('BTech');
    });
});
