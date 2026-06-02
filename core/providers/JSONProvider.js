const fs = require('fs');
const path = require('path');
const DatabaseProvider = require('../DatabaseProvider');

class JSONProvider extends DatabaseProvider {
  constructor(collection, dataDir) {
    super(collection);
    this.dataDir = dataDir;
    this.filePath = path.join(dataDir, `${collection}.json`);
    this.cache = null;
  }

  async init() {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, '{}', 'utf-8');
    }
    this.cache = JSON.parse(fs.readFileSync(this.filePath, 'utf-8'));
  }

  _save() {
    fs.writeFileSync(this.filePath, JSON.stringify(this.cache, null, 2), 'utf-8');
  }

  async getAll() {
    return { ...this.cache };
  }

  async get(id) {
    return this.cache[id] || null;
  }

  async set(id, data) {
    this.cache[id] = data;
    this._save();
    return data;
  }

  async delete(id) {
    const existed = id in this.cache;
    delete this.cache[id];
    if (existed) this._save();
    return existed;
  }

  async update(id, updater) {
    const current = this.cache[id] || {};
    const updated = updater(current);
    this.cache[id] = updated;
    this._save();
    return updated;
  }

  async find(predicate) {
    const results = [];
    for (const [key, value] of Object.entries(this.cache)) {
      if (predicate({ id: key, ...value })) {
        results.push({ id: key, ...value });
      }
    }
    return results;
  }
}

module.exports = JSONProvider;