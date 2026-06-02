/**
 * DatabaseProvider — abstrakcyjna warstwa dostępu do danych.
 * Obecna implementacja: JSON (JSONProvider).
 * W przyszłości: można podmienić na MongoProvider bez zmiany reszty kodu.
 */
class DatabaseProvider {
  /**
   * @param {string} collection - Nazwa kolekcji (np. 'economy', 'xp')
   */
  constructor(collection) {
    this.collection = collection;
    if (new.target === DatabaseProvider) {
      throw new Error('DatabaseProvider is abstract — use JSONProvider or MongoProvider');
    }
  }

  async init() { throw new Error('Not implemented'); }
  async getAll() { throw new Error('Not implemented'); }
  async get(id) { throw new Error('Not implemented'); }
  async set(id, data) { throw new Error('Not implemented'); }
  async delete(id) { throw new Error('Not implemented'); }
  async update(id, updater) { throw new Error('Not implemented'); }
  async find(predicate) { throw new Error('Not implemented'); }
}

module.exports = DatabaseProvider;