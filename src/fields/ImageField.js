import FileField from './FileField.js';
import CropperAdapter from '../adapters/CropperAdapter.js';
import { createElement } from '../utils/DOM.js';

class ImageField extends FileField {
    constructor(config, initialValue, formatInstance) {
        super(config, initialValue, formatInstance);
        this.multiple = false; // Image cropping usually supports 1
        this.cropperInstance = null;
        this.cropConfig = config.crop || null;
        this.cropperInstances = [];
    }

    createViewElement() {
        if (!this.value) {
            return createElement('div', { className: 'format-view-value', text: '-' });
        }
        
        const container = createElement('div', { className: 'format-file-previews' });
        
        let src = this.value;
        if (this.value instanceof File) {
            src = URL.createObjectURL(this.value);
            this.objectUrls.push(src);
        }
        
        const item = createElement('div', { className: 'format-preview-item format-image-preview-item' });
        const img = createElement('img', { className: 'format-preview-img-full', src: src });
        item.appendChild(img);
        container.appendChild(item);
        
        return container;
    }

    createInput() {
        const wrapper = super.createInput();
        wrapper.classList.add('format-image-field');
        return wrapper;
    }

    renderPreviews() {
        this.clearObjectUrls();
        this.previewContainer.innerHTML = '';
        
        // Cleanup old cropper instances
        this.cropperInstances.forEach(cropper => cropper.destroy());
        this.cropperInstances = [];

        this.selectedFiles.forEach((file, index) => {
            const item = createElement('div', { className: 'format-preview-item format-image-preview-item' });
            
            const cropContainer = createElement('div', { className: 'format-crop-container' });
            const url = URL.createObjectURL(file);
            this.objectUrls.push(url);
            
            const img = createElement('img', { 
                className: 'format-preview-img-full',
                src: url 
            });
            cropContainer.appendChild(img);
            item.appendChild(cropContainer);

            const removeBtn = createElement('button', {
                type: 'button',
                className: 'format-preview-remove',
                text: '✕',
                on: {
                    click: (e) => {
                        e.stopPropagation();
                        this.removeFile(index);
                    }
                }
            });
            item.appendChild(removeBtn);

            this.previewContainer.appendChild(item);

            // Initialize Cropper if enabled
            if (this.cropConfig && this.cropConfig.enabled !== false) {
                img.onload = () => {
                    const cropperAdapter = new CropperAdapter(img, this.cropConfig);
                    cropperAdapter.init();
                    this.cropperInstances[index] = cropperAdapter;
                };
            }
        });
    }

    async getValue() {
        if (!this.cropConfig || this.cropConfig.enabled === false) {
            return super.getValue();
        }

        const promises = this.selectedFiles.map(async (file, index) => {
            const cropper = this.cropperInstances[index];
            if (cropper) {
                const outputType = this.cropConfig.outputType || 'image/jpeg';
                const blob = await cropper.getCroppedImage(outputType);
                if (blob) {
                    return new File([blob], file.name, { type: blob.type });
                }
            }
            return file; // Fallback
        });

        const croppedFiles = await Promise.all(promises);
        
        return this.multiple ? croppedFiles : (croppedFiles[0] || null);
    }

    destroy() {
        this.cropperInstances.forEach(cropper => cropper.destroy());
        super.destroy();
    }
}

export default ImageField;
