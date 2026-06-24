import BaseField from './BaseField.js';
import { createElement } from '../utils/DOM.js';

class FileField extends BaseField {
    constructor(config, initialValue, formatInstance) {
        super(config, initialValue, formatInstance);
        this.selectedFiles = [];
        this.multiple = !!config.multiple;
        this.maxFiles = config.upload && config.upload.maxFiles ? config.upload.maxFiles : (this.multiple ? 10 : 1);
        this.objectUrls = [];
    }

    clearObjectUrls() {
        if (this.objectUrls) {
            this.objectUrls.forEach(url => URL.revokeObjectURL(url));
            this.objectUrls = [];
        }
    }

    createViewElement() {
        const vals = Array.isArray(this.value) ? this.value : (this.value ? [this.value] : []);
        const container = createElement('div', { className: 'format-file-previews' });
        
        vals.forEach(val => {
            let name = val;
            if (val instanceof File) name = val.name;
            else if (typeof val === 'string') name = val.split('/').pop();
            
            const item = createElement('div', { className: 'format-preview-item format-view-value' });
            item.appendChild(createElement('div', { className: 'format-preview-info', text: name }));
            container.appendChild(item);
        });
        
        if (vals.length === 0) container.textContent = '-';
        return container;
    }

    createInput() {
        this.fileWrapper = createElement('div', { className: 'format-file-wrapper' });

        this.dropZone = createElement('div', {
            className: 'format-drop-zone',
            on: {
                dragover: this.handleDragOver.bind(this),
                dragleave: this.handleDragLeave.bind(this),
                drop: this.handleDrop.bind(this),
                click: () => this.hiddenInput.click()
            }
        });

        const dropText = createElement('p', { 
            text: this.multiple ? 'Drag & drop files here, or click to select' : 'Drag & drop a file here, or click to select' 
        });
        this.dropZone.appendChild(dropText);

        const acceptedTypes = this.config.upload && this.config.upload.allowed 
            ? this.config.upload.allowed.map(ext => `.${ext}`).join(',') 
            : '*/*';

        this.hiddenInput = createElement('input', {
            type: 'file',
            className: 'format-hidden-file-input',
            style: { display: 'none' },
            accept: acceptedTypes,
            on: {
                change: this.handleFileSelect.bind(this)
            }
        });

        if (this.multiple) {
            this.hiddenInput.multiple = 'multiple';
        }

        this.previewContainer = createElement('div', { className: 'format-file-previews' });

        this.fileWrapper.appendChild(this.dropZone);
        this.fileWrapper.appendChild(this.hiddenInput);
        this.fileWrapper.appendChild(this.previewContainer);

        return this.fileWrapper;
    }

    handleDragOver(e) {
        e.preventDefault();
        e.stopPropagation();
        this.dropZone.classList.add('format-drag-over');
    }

    handleDragLeave(e) {
        e.preventDefault();
        e.stopPropagation();
        this.dropZone.classList.remove('format-drag-over');
    }

    handleDrop(e) {
        e.preventDefault();
        e.stopPropagation();
        this.dropZone.classList.remove('format-drag-over');
        
        if (e.dataTransfer && e.dataTransfer.files) {
            this.processFiles(e.dataTransfer.files);
        }
    }

    handleFileSelect(e) {
        if (e.target.files) {
            this.processFiles(e.target.files);
        }
        e.target.value = ''; // Reset input so same file can be selected again if removed
    }

    processFiles(fileList) {
        let newFiles = Array.from(fileList);

        if (this.multiple) {
            if (this.selectedFiles.length + newFiles.length > this.maxFiles) {
                this.showError(`Maximum ${this.maxFiles} files allowed.`);
                newFiles = newFiles.slice(0, this.maxFiles - this.selectedFiles.length);
            }
            this.selectedFiles = this.selectedFiles.concat(newFiles);
        } else {
            this.selectedFiles = [newFiles[0]];
        }

        this.updateValue();
        this.renderPreviews();
    }

    removeFile(index) {
        this.selectedFiles.splice(index, 1);
        this.updateValue();
        this.renderPreviews();
    }

    updateValue() {
        this.value = this.multiple ? this.selectedFiles : (this.selectedFiles[0] || null);
        this.format.triggerChange(this.config.name, this.value);
        this.clearError();
        if (typeof this.debouncedValidate === 'function') {
            this.debouncedValidate();
        }
    }

    getValue() {
        return this.value;
    }

    renderPreviews() {
        this.clearObjectUrls();
        this.previewContainer.innerHTML = '';
        
        this.selectedFiles.forEach((file, index) => {
            const item = createElement('div', { className: 'format-preview-item' });
            
            if (file.type.startsWith('image/')) {
                const url = URL.createObjectURL(file);
                this.objectUrls.push(url);
                const img = createElement('img', { 
                    className: 'format-preview-img',
                    src: url 
                });
                item.appendChild(img);
            } else {
                const icon = createElement('div', { 
                    className: 'format-preview-icon',
                    text: '📄' 
                });
                item.appendChild(icon);
            }

            const name = createElement('div', { className: 'format-preview-name', text: file.name });
            const size = createElement('div', { className: 'format-preview-size', text: this.formatBytes(file.size) });
            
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

            const infoContainer = createElement('div', { className: 'format-preview-info' });
            infoContainer.appendChild(name);
            infoContainer.appendChild(size);

            item.appendChild(infoContainer);
            item.appendChild(removeBtn);

            this.previewContainer.appendChild(item);
        });
    }

    formatBytes(bytes, decimals = 2) {
        if (!+bytes) return '0 Bytes';
        const k = 1024;
        const dm = decimals < 0 ? 0 : decimals;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
    }

    destroy() {
        this.clearObjectUrls();
    }

    reset() {
        super.reset();
        this.selectedFiles = [];
        this.renderPreviews();
    }
}

export default FileField;
