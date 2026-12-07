const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const app = require('../server');
const { Equipment } = require('../models/Equipment');
const { Issue } = require('../models/Issue');

let mongoServer;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await Equipment.deleteMany({});
  await Issue.deleteMany({});
});

describe('Equipment API', () => {
  it('should create an equipment item with valid fields', async () => {
    const res = await request(app)
      .post('/api/equipment')
      .send({
        name: 'Wireless Lavalier Mic',
        category: 'Microphone',
        assetTag: 'TEST-MIC-01',
        condition: 'new',
        notes: 'Test note',
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.assetTag).toBe('TEST-MIC-01');
    expect(res.body.data.status).toBe('available');
  });

  it('should reject duplicate assetTag with 409 Conflict', async () => {
    await Equipment.create({
      name: 'Item 1',
      category: 'Cable',
      assetTag: 'DUP-TAG-01',
      status: 'available',
      condition: 'good',
    });

    const res = await request(app)
      .post('/api/equipment')
      .send({
        name: 'Item 2',
        category: 'Stand',
        assetTag: 'DUP-TAG-01',
      });

    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('should reject validation failures with 422 Unprocessable Entity', async () => {
    const res = await request(app)
      .post('/api/equipment')
      .send({
        name: '',
        category: 'InvalidCategory',
      });

    expect(res.statusCode).toBe(422);
    expect(res.body.success).toBe(false);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });
});

describe('Issue & Return Flow with Flagging Logic', () => {
  it('should create an issue, transition equipment to "issued", and reject duplicate issue', async () => {
    const mic = await Equipment.create({
      name: 'Dynamic Mic',
      category: 'Microphone',
      assetTag: 'MIC-TEST-99',
      status: 'available',
      condition: 'good',
    });

    const issueRes = await request(app)
      .post('/api/issues')
      .send({
        eventName: 'Campus Fest',
        borrowerName: 'Alice Green',
        borrowerContact: 'alice@campus.edu',
        issuedBy: 'Admin Bob',
        expectedReturnDate: new Date(Date.now() + 86400000).toISOString(),
        items: [
          {
            equipment: mic._id.toString(),
            conditionAtIssue: 'good',
            issueNotes: 'Handle with care',
          },
        ],
      });

    expect(issueRes.statusCode).toBe(201);
    expect(issueRes.body.data.status).toBe('open');

    // Verify equipment is now issued
    const updatedMic = await Equipment.findById(mic._id);
    expect(updatedMic.status).toBe('issued');

    // Attempting to issue again must fail with 400
    const failIssue = await request(app)
      .post('/api/issues')
      .send({
        eventName: 'Another Event',
        borrowerName: 'Charlie',
        borrowerContact: '555-1234567',
        issuedBy: 'Admin Bob',
        expectedReturnDate: new Date(Date.now() + 86400000).toISOString(),
        items: [{ equipment: mic._id.toString(), conditionAtIssue: 'good' }],
      });

    expect(failIssue.statusCode).toBe(400);
    expect(failIssue.body.message).toContain('unavailable');
  });

  it('should auto-flag DAMAGED when condition at return is worse than at issue', async () => {
    const cable = await Equipment.create({
      name: 'Heavy XLR Cable',
      category: 'Cable',
      assetTag: 'CBL-TEST-99',
      status: 'available',
      condition: 'good',
    });

    const issue = await request(app)
      .post('/api/issues')
      .send({
        eventName: 'Band Night',
        borrowerName: 'Rock Band',
        borrowerContact: 'band@music.org',
        issuedBy: 'Admin Bob',
        expectedReturnDate: new Date(Date.now() + 86400000).toISOString(),
        items: [{ equipment: cable._id.toString(), conditionAtIssue: 'good' }],
      });

    const issueId = issue.body.data._id;

    // Return with condition "damaged"
    const returnRes = await request(app)
      .patch(`/api/issues/${issueId}/return`)
      .send({
        returns: [
          {
            equipmentId: cable._id.toString(),
            returned: true,
            conditionAtReturn: 'damaged',
            returnNotes: 'Connector pins bent',
          },
        ],
      });

    expect(returnRes.statusCode).toBe(200);
    const updatedItem = returnRes.body.data.items[0];
    expect(updatedItem.returned).toBe(true);
    expect(updatedItem.flags).toContain('damaged');
    expect(returnRes.body.data.status).toBe('closed_with_issues');

    // Equipment should now be under_repair in inventory
    const updatedCable = await Equipment.findById(cable._id);
    expect(updatedCable.status).toBe('under_repair');
    expect(updatedCable.condition).toBe('damaged');
  });

  it('should auto-flag MISSING when item returned is false and set equipment status to missing', async () => {
    const stand = await Equipment.create({
      name: 'Tripod Stand',
      category: 'Stand',
      assetTag: 'STD-TEST-99',
      status: 'available',
      condition: 'fair',
    });

    const issue = await request(app)
      .post('/api/issues')
      .send({
        eventName: 'Guest Lecture',
        borrowerName: 'Prof. Smith',
        borrowerContact: 'smith@univ.edu',
        issuedBy: 'Tech Desk',
        expectedReturnDate: new Date(Date.now() + 86400000).toISOString(),
        items: [{ equipment: stand._id.toString(), conditionAtIssue: 'fair' }],
      });

    const issueId = issue.body.data._id;

    // Process return with returned = false (missing)
    const returnRes = await request(app)
      .patch(`/api/issues/${issueId}/return`)
      .send({
        returns: [
          {
            equipmentId: stand._id.toString(),
            returned: false,
            returnNotes: 'Could not be found at lecture hall',
          },
        ],
      });

    expect(returnRes.statusCode).toBe(200);
    const updatedItem = returnRes.body.data.items[0];
    expect(updatedItem.returned).toBe(false);
    expect(updatedItem.flags).toContain('missing');

    const updatedStand = await Equipment.findById(stand._id);
    expect(updatedStand.status).toBe('missing');
  });
});
