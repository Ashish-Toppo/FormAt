/**
 * Field Registry
 * Manages available field types
 */
class FieldRegistry {
    constructor() {
        this.fields = new Map();
    }

    register(name, fieldClass) {
        if (typeof name !== 'string' || !name) {
            throw new Error("Field name must be a valid string.");
        }
        if (!fieldClass) {
            throw new Error(`Field class for ${name} must be provided.`);
        }
        this.fields.set(name, fieldClass);
    }

    get(name) {
        if (!this.fields.has(name)) {
            throw new Error(`Field type "${name}" is not registered.`);
        }
        return this.fields.get(name);
    }

    has(name) {
        return this.fields.has(name);
    }
}

// Export a singleton instance
const registry = new FieldRegistry();
export default registry;
