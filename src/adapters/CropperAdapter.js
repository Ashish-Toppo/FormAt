class CropperAdapter {
    constructor(imageEl, config) {
        this.imageEl = imageEl;
        this.config = config;
        this.cropper = null;
    }

    init() {
        if (!window.Cropper) {
            console.warn('Cropper.js is not loaded. Please include it via CDN or bundler.');
            return;
        }

        // Parse aspectRatio string like "16:9" to float
        let aspectRatio = NaN;
        if (this.config.aspectRatio) {
            if (typeof this.config.aspectRatio === 'string' && this.config.aspectRatio.includes(':')) {
                const [w, h] = this.config.aspectRatio.split(':');
                aspectRatio = parseFloat(w) / parseFloat(h);
            } else {
                aspectRatio = parseFloat(this.config.aspectRatio);
            }
        }

        const cropperConfig = {
            aspectRatio: aspectRatio,
            viewMode: 1,
            autoCropArea: 1,
            ...this.config.cropperOptions
        };

        this.cropper = new window.Cropper(this.imageEl, cropperConfig);
    }

    async getCroppedImage(outputType = 'image/jpeg') {
        if (!this.cropper) return null;

        return new Promise((resolve) => {
            const canvas = this.cropper.getCroppedCanvas({
                minWidth: this.config.minWidth || 0,
                minHeight: this.config.minHeight || 0
            });
            
            canvas.toBlob((blob) => {
                resolve(blob);
            }, outputType);
        });
    }

    destroy() {
        if (this.cropper) {
            this.cropper.destroy();
        }
    }
}

export default CropperAdapter;
