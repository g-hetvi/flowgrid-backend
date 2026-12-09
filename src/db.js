import { MongoClient } from 'mongodb';
import { config } from './config.js';
import { randomUUID } from 'node:crypto';
let client, database;
export const col = name => database.collection(name);
export const doc = (data = {}) => ({ _id: randomUUID(), ...data, createdAt: new Date(), updatedAt: new Date() });
export const now = () => new Date();
export async function connectDb() {
  client = new MongoClient(config.mongoUrl, { serverSelectionTimeoutMS: 15000 });
  await client.connect(); database = client.db(config.mongoDb);
  await Promise.all([
    col('users').createIndex({ email: 1 }, { unique: true }),
    col('companies').createIndex({ email: 1 }, { unique: true }),
    col('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    col('sessions').createIndex({ userId: 1 }),
    col('resets').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    col('resets').createIndex({ userId: 1 }),
    col('parcels').createIndex({ ownerCompanyId: 1, status: 1 }),
    col('parcels').createIndex({ assignedCompanyId: 1, status: 1 }),
    col('capacities').createIndex({ originKey: 1, destinationKey: 1, startAt: 1, endAt: 1 }),
    col('capacities').createIndex({ companyId: 1 }),
    col('handovers').createIndex({ senderCompanyId: 1, status: 1 }),
    col('handovers').createIndex({ receiverCompanyId: 1, status: 1 }),
    col('handovers').createIndex({ parcelId: 1, status: 1 }),
    col('events').createIndex({ parcelId: 1, createdAt: -1 }),
    col('activities').createIndex({ companyId: 1, createdAt: -1 }),
    col('jobs').createIndex({ status: 1, updatedAt: 1 }),
    col('workers').createIndex({ heartbeatAt: 1 }),
  ]);
}
export async function closeDb() { await client?.close(); }
export async function pingDb() { await database.command({ ping: 1 }); }
export async function tx(fn) { return client.withSession(s => s.withTransaction(() => fn(s))); }
