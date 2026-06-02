const fs = require('fs');
const path = require('path');

const channelsPath = path.resolve(__dirname, 'channels.json');

let channels = {};
if (fs.existsSync(channelsPath)) {
  channels = JSON.parse(fs.readFileSync(channelsPath, 'utf-8'));
}

module.exports = channels;