import FormAt from './core/FormAt.js';
import TextField from './fields/TextField.js';
import SelectField from './fields/SelectField.js';
import FileField from './fields/FileField.js';
import ImageField from './fields/ImageField.js';
import EditorField from './fields/EditorField.js';
import RepeaterField from './fields/RepeaterField.js';

import './themes/default.css';

// Register standard fields
FormAt.FieldRegistry.register('text', TextField);
FormAt.FieldRegistry.register('email', TextField);
FormAt.FieldRegistry.register('password', TextField);
FormAt.FieldRegistry.register('number', TextField);
FormAt.FieldRegistry.register('hidden', TextField);
FormAt.FieldRegistry.register('textarea', TextField);

FormAt.FieldRegistry.register('select', SelectField);

FormAt.FieldRegistry.register('file', FileField);
FormAt.FieldRegistry.register('image', ImageField);
FormAt.FieldRegistry.register('editor', EditorField);
FormAt.FieldRegistry.register('repeater', RepeaterField);

import EditorRegistry from './adapters/EditorRegistry.js';
import TinyAdapter from './adapters/TinyAdapter.js';
import QuillAdapter from './adapters/QuillAdapter.js';
import CKEditorAdapter from './adapters/CKEditorAdapter.js';

EditorRegistry.register('tinymce', TinyAdapter);
EditorRegistry.register('quill', QuillAdapter);
EditorRegistry.register('ckeditor', CKEditorAdapter);

// Expose to window for CDN/Script tag usage
if (typeof window !== 'undefined') {
    window.FormAt = FormAt;
}

export default FormAt;
