class EventEmitter {
    constructor() {
        this._events = {};
    }

    on(event, callback) {
        if (!this._events[event]) {
            this._events[event] = [];
        }
        this._events[event].push(callback);
        return this; // For chaining
    }

    off(event, callback) {
        if (!this._events[event]) return this;
        
        if (!callback) {
            // Remove all callbacks for this event
            delete this._events[event];
        } else {
            this._events[event] = this._events[event].filter(cb => cb !== callback);
        }
        return this;
    }

    trigger(event, payload) {
        if (!this._events[event]) return;
        
        this._events[event].forEach(callback => {
            try {
                callback(payload);
            } catch (err) {
                console.error(`Error in event listener for "${event}":`, err);
            }
        });
    }

    once(event, callback) {
        const wrapper = (payload) => {
            this.off(event, wrapper);
            callback(payload);
        };
        this.on(event, wrapper);
        return this;
    }
}

export default EventEmitter;
