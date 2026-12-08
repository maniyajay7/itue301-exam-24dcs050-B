const parcelEvents = require('../events/parcelEvents');

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function handleParcelBooked(payload) {
  const { trackingId, destinationCity, email } = payload || {};
  console.log(
    `[NOTIFY] start | ${new Date().toISOString()} | Sending SMS confirmation for ${trackingId} -> ${destinationCity} (${email || 'customer'})`
  );

  // Simulated 2-second non-blocking SMS dispatch
  await delay(2000);

  console.log(
    `[NOTIFY] done  | ${new Date().toISOString()} | SMS confirmation delivered for ${trackingId}`
  );
}

parcelEvents.on('parcel-booked', (payload) => {
  handleParcelBooked(payload).catch((err) => {
    console.error(`[NOTIFY] error | ${new Date().toISOString()} | ${err.message}`);
  });
});

module.exports = parcelEvents;
