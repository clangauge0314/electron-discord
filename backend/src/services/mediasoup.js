const mediasoup = require('mediasoup');
const config = require('../config');

let worker = null;

async function createWorker() {
  if (worker) {
    return worker;
  }

  worker = await mediasoup.createWorker({
    logLevel: config.mediasoup.worker.logLevel,
    logTags: config.mediasoup.worker.logTags,
    rtcMinPort: config.mediasoup.worker.rtcMinPort,
    rtcMaxPort: config.mediasoup.worker.rtcMaxPort,
  });

  worker.on('died', () => {
    console.error('mediasoup worker died, exiting in 2 seconds... [pid:%d]', worker.pid);
    setTimeout(() => process.exit(1), 2000);
  });

  console.log('Mediasoup worker created [pid:%d]', worker.pid);
  return worker;
}

async function createRouter(roomId, rooms) {
  const existingRoom = rooms.get(roomId);
  if (existingRoom) {
    return existingRoom.router;
  }

  if (!worker) {
    await createWorker();
  }

  const { mediaCodecs } = config.mediasoup.router;
  const router = await worker.createRouter({ mediaCodecs });
  return router;
}

function getWorker() {
  return worker;
}

module.exports = {
  createWorker,
  createRouter,
  getWorker,
};
