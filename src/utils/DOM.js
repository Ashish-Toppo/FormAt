/**
 * Utility functions for DOM manipulation
 */

export function createElement(tag, attributes = {}, children = []) {
    const el = document.createElement(tag);

    for (const [key, value] of Object.entries(attributes)) {
        if (key === 'className') {
            el.className = value;
        } else if (key === 'dataset') {
            for (const [dataKey, dataValue] of Object.entries(value)) {
                el.dataset[dataKey] = dataValue;
            }
        } else if (key === 'style' && typeof value === 'object') {
            Object.assign(el.style, value);
        } else if (key === 'on' && typeof value === 'object') {
            for (const [event, handler] of Object.entries(value)) {
                el.addEventListener(event, handler);
            }
        } else if (key === 'html') {
            el.innerHTML = value;
        } else if (key === 'text') {
            el.textContent = value;
        } else if (value !== null && value !== undefined) {
            el.setAttribute(key, value);
        }
    }

    children.forEach(child => {
        if (typeof child === 'string' || typeof child === 'number') {
            el.appendChild(document.createTextNode(child));
        } else if (child instanceof Node) {
            el.appendChild(child);
        }
    });

    return el;
}

export function appendChildren(parent, children) {
    children.forEach(child => {
        if (child) {
            parent.appendChild(child);
        }
    });
}

export function removeElement(element) {
    if (element && element.parentNode) {
        element.parentNode.removeChild(element);
    }
}
