import BaseField from './BaseField.js';
import { createElement } from '../utils/DOM.js';

class TextField extends BaseField {
    createInput() {
        const type = this.config.type === 'password' ? 'password' :
                     this.config.type === 'email' ? 'email' :
                     this.config.type === 'number' ? 'number' : 
                     this.config.type === 'hidden' ? 'hidden' : 'text';

        if (type === 'hidden') {
            this.wrapper.style.display = 'none';
        }

        const inputProps = {
            id: `format-input-${this.config.name}`,
            name: this.config.name,
            type: type,
            className: 'format-input',
            value: this.value,
            placeholder: this.config.placeholder || '',
            on: {
                input: this.onChange.bind(this)
            }
        };

        if (this.config.attributes) {
            Object.assign(inputProps, this.config.attributes);
        }

        if (this.config.type === 'textarea') {
            delete inputProps.type;
            const el = createElement('textarea', inputProps);
            el.value = this.value;
            return el;
        }

        return createElement('input', inputProps);
    }
}

export default TextField;
