import { describe, it, expect, vi, beforeEach } from 'vitest';
import Validator from '../src/core/Validator.js';

describe('Validator Engine', () => {
    
    describe('Synchronous Rules', () => {
        it('validates "required" rule correctly', async () => {
            const config = { name: 'test', rules: ['required'] };
            
            const err1 = await Validator.validateField(config, '');
            expect(err1.length).toBe(1);
            expect(err1[0]).toContain('required');

            const err2 = await Validator.validateField(config, null);
            expect(err2.length).toBe(1);

            const err3 = await Validator.validateField(config, []);
            expect(err3.length).toBe(1);

            const valid = await Validator.validateField(config, 'hello');
            expect(valid.length).toBe(0);
        });

        it('validates "email" rule correctly', async () => {
            const config = { name: 'test', rules: ['email'] };
            
            const err1 = await Validator.validateField(config, 'not-an-email');
            expect(err1.length).toBe(1);
            expect(err1[0]).toContain('valid email');

            const valid = await Validator.validateField(config, 'test@example.com');
            expect(valid.length).toBe(0);
        });

        it('validates "min" and "max" rules for numbers', async () => {
            const config = { name: 'test', rules: ['min:10', 'max:50'] };
            
            const errMin = await Validator.validateField(config, 5);
            expect(errMin.length).toBe(1);
            
            const errMax = await Validator.validateField(config, 60);
            expect(errMax.length).toBe(1);

            const valid = await Validator.validateField(config, 25);
            expect(valid.length).toBe(0);
        });

        it('validates "minLength" and "maxLength" rules', async () => {
            const config = { name: 'test', rules: ['minLength:5', 'maxLength:10'] };
            
            expect((await Validator.validateField(config, '1234')).length).toBe(1);
            expect((await Validator.validateField(config, '12345678901')).length).toBe(1);
            expect((await Validator.validateField(config, '123456')).length).toBe(0);
        });

        it('validates "regex" rule', async () => {
            const config = { name: 'test', rules: ['regex:^[a-z]+$'] };
            expect((await Validator.validateField(config, 'abc1')).length).toBe(1);
            expect((await Validator.validateField(config, 'abc')).length).toBe(0);
        });

        it('validates "fileSize" and "fileType"', async () => {
            const configSize = { name: 'test', rules: ['fileSize:1MB'] };
            const largeFile = new File(['a'.repeat(2 * 1024 * 1024)], 'large.txt'); // 2MB
            expect((await Validator.validateField(configSize, largeFile)).length).toBe(1);

            const configType = { name: 'test', rules: ['fileType:jpg,png'] };
            const docFile = new File([''], 'test.pdf', { type: 'application/pdf' });
            expect((await Validator.validateField(configType, docFile)).length).toBe(1);

            const imgFile = new File([''], 'test.png', { type: 'image/png' });
            expect((await Validator.validateField(configType, imgFile)).length).toBe(0);
        });

        it('validates using customValidation hook', async () => {
            const config = { 
                name: 'test', 
                customValidation: async (val) => val === 'secret' ? true : 'Invalid secret'
            };
            expect((await Validator.validateField(config, 'bad')).length).toBe(1);
            expect((await Validator.validateField(config, 'secret')).length).toBe(0);
        });
    });

    describe('Asynchronous Rules', () => {
        beforeEach(() => {
            global.fetch = vi.fn();
        });

        it('handles async endpoint returning valid:true', async () => {
            global.fetch.mockResolvedValueOnce({
                ok: true,
                json: async () => ({ valid: true })
            });

            const config = { name: 'test', rules: [{ async: '/api/check?val={value}' }] };
            const errors = await Validator.validateField(config, 'user123');
            
            expect(global.fetch).toHaveBeenCalledWith('/api/check?val=user123', expect.anything());
            expect(errors.length).toBe(0);
        });

        it('handles async endpoint returning valid:false with message', async () => {
            global.fetch.mockResolvedValueOnce({
                json: async () => ({ valid: false, message: 'Username is taken' })
            });

            const config = { name: 'test', rules: [{ async: '/api/check?val={value}' }] };
            const errors = await Validator.validateField(config, 'admin');
            
            expect(errors.length).toBe(1);
            expect(errors[0]).toBe('Username is taken');
        });
    });

});
