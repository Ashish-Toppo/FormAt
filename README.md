# FormAt.js

A vanilla JavaScript, framework-independent, production-ready Form Builder library for creating CRUD admin panels quickly.

## Features
- **Pure JavaScript**: No React, Vue, or jQuery required.
- **Modular Architecture**: Built with ES6 modules.
- **Schema-Driven**: Generate forms automatically from JSON-like configuration.
- **Advanced Validation Engine**: Built-in rules (`required`, `email`, `min`, `max`, `fileSize`, `fileType`, etc.) and Async backend validation.
- **Enterprise Ready**: Natively supports Repeater Arrays, Background Autosave, Computed Fields, and IAM Permission structures.
- **Native A11y**: Screen-reader and ARIA compliant out-of-the-box.
- **Rich Media**: Built-in support for Multiple File Uploads, Drag & Drop, and Cropper.js image cropping.
- **WYSIWYG**: Built-in TinyMCE, Quill, and CKEditor adapters.
- **Modes**: Support for `create`, `edit` (with Dirty state tracking), and `view` (read-only typography).

## Live Examples

Check out the `examples/` directory for ready-to-run HTML demos:
- `repeater-form.html` (Dynamic nested forms)
- `computed-form.html` (Auto-calculated math/strings)
- `permissions-form.html` (IAM role simulation)
- `view-mode.html` (CRUD mode toggling)
- `autosave-form.html` (Background draft polling)

## Development & Build Setup

This library uses Vite for a lightning-fast build process.
It requires Node.js (we recommend Node v20 LTS as specified in `.nvmrc`).

```bash
# 1. Use the correct Node version
nvm use

# 2. Install dependencies
npm install

# 3. Build the library
npm run build
```

This will generate the `dist/` directory containing:
- `format.esm.js` (for ES Module imports)
- `format.min.js` (for traditional `<script>` tags)
- `format.css` (bundled styling)

## Usage Types

We support both modern ES module imports and traditional browser script tags.

### 1. Modern JavaScript (ES Modules)

If you are using a bundler (Webpack, Vite, Rollup) or native ES Modules:

```html
<!-- Import the compiled CSS -->
<link rel="stylesheet" href="path/to/dist/format.css">

<script type="module">
    // Using native ES modules or bundler
    import FormAt from 'format-js'; // if installed via npm
    // OR: import FormAt from './dist/format.esm.js';

    FormAt.create('#form-container', {
        endpoint: '/api/users',
        fields: [
            { type: 'text', name: 'firstName', label: 'First Name' }
        ],
        onSuccess: (response) => console.log('Success!', response)
    });
</script>
```

### 2. Traditional HTML/PHP (Global Script)

If you just want to drop the files into an existing PHP/HTML project without a bundler:

```html
<head>
    <!-- 1. Import compiled CSS -->
    <link rel="stylesheet" href="path/to/dist/format.css">
</head>
<body>
    <div id="form-container"></div>

    <!-- 2. Import compiled JS (exposes window.FormAt) -->
    <script src="path/to/dist/format.min.js"></script>

    <!-- 3. Use it globally -->
    <script>
        document.addEventListener('DOMContentLoaded', function() {
            FormAt.create('#form-container', {
                fields: [
                    { type: 'text', name: 'firstName', label: 'First Name' }
                ],
                onSuccess: function(response) {
                    console.log('Success!', response);
                }
            });
        });
    </script>
</body>
```

## Advanced Components

### Image Upload with Cropping
Requires [Cropper.js](https://github.com/fengyuanchen/cropperjs). Include it via CDN before initializing your form.

```javascript
{
    type: 'image',
    name: 'banner',
    label: 'Banner Image',
    upload: { maxSize: '2MB', allowed: ['jpg', 'png'] },
    crop: { enabled: true, aspectRatio: '16:9', minWidth: 800, outputType: 'image/webp' }
}
```

### WYSIWYG Editor
Requires the respective library (TinyMCE, Quill.js, or CKEditor 5) to be included via CDN.

```javascript
{
    type: 'editor',
    name: 'description',
    driver: 'tinymce' // Supported drivers: 'tinymce', 'quill', 'ckeditor'
}
```

## Conditional Logic (Show/Hide) ⭐

FormAt supports dynamic show/hide conditional logic out of the box. You can conditionally display fields based on the values of other fields using the `showWhen` configuration.

```javascript
{
    type: 'select',
    name: 'is_hosteller',
    label: 'Are you a hosteller?',
    options: ['yes', 'no']
},
{
    type: 'text',
    name: 'room_no',
    label: 'Room Number',
    showWhen: {
        field: 'is_hosteller',
        equals: 'yes' // Also supports `notEquals` and `in: ['yes', 'maybe']`
    }
}
```
*Note: Fields hidden by conditional logic are completely ignored during validation and form submission to ensure data integrity.*

## Native Accessibility (A11y) ♿

FormAt automatically handles focus management and ARIA bindings.
- Inputs are dynamically bound to errors using `aria-describedby`
- Native `aria-invalid`, `aria-required`, and `aria-busy` states are managed automatically
- Focus is automatically drawn to the first input when validation fails
- Screen readers accurately track dynamically added/removed repeater rows

## Background Autosave ⭐

Don't let users lose data on long forms. FormAt can automatically poll and save partial drafts in the background.

```javascript
FormAt.create('#form', {
    autosave: {
        enabled: true,
        interval: 30000, // Background save every 30 seconds
        endpoint: '/api/drafts' // Optional: custom endpoint for drafts
    },
    fields: [ ... ]
});
```
*Autosave bypasses strict validation (since drafts are often incomplete) and automatically handles the "Saving draft..." -> "Saved" UI state next to the Submit button.*

## Modes: Create, Edit, View ⭐

Easily handle all CRUD operations natively by switching the `mode` parameter.

```javascript
FormAt.create('#form', {
    mode: 'view', // 'create', 'edit', or 'view'
    data: { name: 'Ashish' },
    fields: [ { type: 'text', name: 'name', label: 'Name' } ]
});
```
*In `view` mode, the library completely strips inputs and standardizes beautiful typography to display the data.*

## Dependent Dropdowns (Cascading Selects) ⭐

Easily create cascading selects (e.g., Campus -> Hostel -> Room) where options are fetched dynamically based on another field's value.

```javascript
{
    type: 'select',
    name: 'campus'
},
{
    type: 'select',
    name: 'hostel',
    dependsOn: 'campus',
    endpoint: '/api/hostels?campus={value}', // {value} is replaced automatically
    dataPath: 'data.items', // (Optional) path to the array in JSON response
    labelKey: 'title',      // (Optional) map API field to option text
    valueKey: 'id'          // (Optional) map API field to option value
}
```

## IAM Permission Fields 🔥 (Enterprise)

Tie fields directly into your IAM (Identity and Access Management) system. FormAt will automatically strip out or secure fields that the user doesn't have permission to see or edit.

```javascript
FormAt.create('#form', {
    permissions: ['employee.salary.view'], // User's active permissions
    fields: [
        {
            type: 'number',
            name: 'salary',
            label: 'Salary',
            permission: 'employee.salary.edit',
            permissionAction: 'readonly' // 'hide' (default) or 'readonly'
        }
    ]
});
```
*If a user lacks the required permission, the field will either be completely hidden (and stripped from submission) or forced into a visual `readonly` state.*

## Computed Fields (Auto-calculation) ⭐

Fields can automatically calculate their value based on the current state of other fields. Perfect for dynamic totals, invoices, or concatenated strings.

```javascript
{
    type: 'number',
    name: 'price'
},
{
    type: 'number',
    name: 'quantity'
},
{
    type: 'number',
    name: 'total',
    computed: (data) => {
        return (data.price || 0) * (data.quantity || 0);
    }
}
```

## Repeater Fields (Form Arrays) ⭐

Easily collect an array of objects by allowing users to dynamically add and remove grouped rows.

```javascript
{
    type: 'repeater',
    name: 'education',
    label: 'Education History',
    addText: '+ Add Qualification', // Custom button text
    minRows: 1, // Require at least 1 row
    fields: [
        { type: 'text', name: 'degree', label: 'Degree' },
        { type: 'text', name: 'year', label: 'Year' }
    ]
}
```
*The resulting data will be parsed cleanly as `education: [{degree: '...', year: '...'}, ...]`.*

## Async Validation ⭐

Perform real-time server-side validation seamlessly. FormAt automatically debounces the user's input, shows a helpful "Checking..." UI, and handles the API response.

```javascript
{
    type: 'email',
    name: 'email',
    label: 'Email Address',
    rules: [
        'required',
        'email',
        { async: '/api/check-email?email={value}' }
    ]
}
```
*Your endpoint should return JSON like:* `{ "valid": false, "message": "Email already exists" }`

## Dirty State Tracking ⭐

FormAt provides an `isDirty()` method to easily track if the user has changed any data inside the form. This is especially useful for preventing accidental navigation or enabling/disabling submit buttons.

```javascript
const form = FormAt.create('#form', {
    mode: 'edit',
    data: { name: 'Ashish' },
    fields: [ { type: 'text', name: 'name', label: 'Name' } ]
});

console.log(form.isDirty()); // false

// User types "Ashish Toppo" in the input field...

console.log(form.isDirty()); // true
```

## Extending the Library

You can create your own fields by extending `BaseField`.

```javascript
import FormAt from 'format-js'; // or from dist/format.esm.js

// Accessing the internal registry:
FormAt.FieldRegistry.register('color', MyCustomColorFieldClass);
FormAt.Validator.register('customRule', (val) => val === 'secret', 'Error msg');
```
