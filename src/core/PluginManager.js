/**
 * Plugin Manager
 * Handles hook execution for plugins
 */
class PluginManager {
    constructor() {
        this.plugins = [];
    }

    use(plugin) {
        if (!plugin) return;
        this.plugins.push(plugin);
        
        if (typeof plugin.install === 'function') {
            plugin.install(this);
        }
    }

    async executeHook(hookName, context, ...args) {
        for (const plugin of this.plugins) {
            if (typeof plugin[hookName] === 'function') {
                try {
                    await plugin[hookName].apply(context, args);
                } catch (e) {
                    console.error(`Error in plugin hook ${hookName}:`, e);
                }
            }
        }
    }
}

export default PluginManager;
