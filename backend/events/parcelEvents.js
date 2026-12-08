const EventEmitter = require('events');

class ParcelEventBus extends EventEmitter {}

const parcelEvents = new ParcelEventBus();

module.exports = parcelEvents;
