class EditorRegistry {
    constructor() {
        this.adapters = new Map();
    }

    register(name, adapterClass) {
        this.adapters.set(name, adapterClass);
    }

    get(name) {
        if (!this.adapters.has(name)) {
            throw new Error(`Editor adapter "${name}" is not registered.`);
        }
        return this.adapters.get(name);
    }
}

const registry = new EditorRegistry();
export default registry;
