require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('./config/db');
const { Equipment } = require('./models/Equipment');
const { Issue } = require('./models/Issue');

const seedData = async () => {
  try {
    await connectDB();
    console.log('[Seed] Clearing existing database collections...');
    await Equipment.deleteMany({});
    await Issue.deleteMany({});

    console.log('[Seed] Inserting 20 equipment items...');
    const equipmentItems = [
      { name: 'Shure SM58 Dynamic Vocal Mic', category: 'Microphone', assetTag: 'MIC-001', status: 'available', condition: 'good', notes: 'Main stage vocal mic' },
      { name: 'Shure SM58 Dynamic Vocal Mic #2', category: 'Microphone', assetTag: 'MIC-002', status: 'available', condition: 'new', notes: 'Backup vocal mic' },
      { name: 'Sennheiser e835 Vocal Microphone', category: 'Microphone', assetTag: 'MIC-003', status: 'available', condition: 'good', notes: 'Auditorium handheld' },
      { name: 'Rode Wireless GO II Dual Mic System', category: 'Microphone', assetTag: 'MIC-004', status: 'available', condition: 'fair', notes: 'Includes 2 transmitters and 1 receiver' },
      { name: 'Audio-Technica AT2020 Cardioid Condenser', category: 'Microphone', assetTag: 'MIC-005', status: 'available', condition: 'good', notes: 'Requires phantom power' },

      { name: 'XLR Cable 25ft Heavy Duty', category: 'Cable', assetTag: 'CBL-001', status: 'available', condition: 'good', notes: 'Neutrik connectors' },
      { name: 'XLR Cable 25ft Heavy Duty #2', category: 'Cable', assetTag: 'CBL-002', status: 'available', condition: 'good', notes: 'Neutrik connectors' },
      { name: 'XLR Cable 50ft Long Run', category: 'Cable', assetTag: 'CBL-003', status: 'available', condition: 'fair', notes: 'Outdoor rated' },
      { name: '1/4 Inch Instrument TS Cable 15ft', category: 'Cable', assetTag: 'CBL-004', status: 'available', condition: 'good', notes: 'Gold-plated straight jack' },
      { name: 'Speakon Speaker Cable 30ft', category: 'Cable', assetTag: 'CBL-005', status: 'available', condition: 'new', notes: 'High power 12AWG' },

      { name: 'On-Stage Tripod Boom Mic Stand', category: 'Stand', assetTag: 'STD-001', status: 'available', condition: 'good', notes: 'Adjustable boom arm' },
      { name: 'On-Stage Tripod Boom Mic Stand #2', category: 'Stand', assetTag: 'STD-002', status: 'available', condition: 'fair', notes: 'Slightly stiff clutch' },
      { name: 'Heavy Duty Speaker Stand Pair A', category: 'Stand', assetTag: 'STD-003', status: 'available', condition: 'good', notes: 'Locking pin included' },
      { name: 'Heavy Duty Speaker Stand Pair B', category: 'Stand', assetTag: 'STD-004', status: 'available', condition: 'good', notes: 'Locking pin included' },

      { name: 'QSC K12.2 Powered 2000W PA Speaker', category: 'Speaker', assetTag: 'SPK-001', status: 'available', condition: 'good', notes: 'Main PA speaker Left' },
      { name: 'QSC K12.2 Powered 2000W PA Speaker #2', category: 'Speaker', assetTag: 'SPK-002', status: 'available', condition: 'good', notes: 'Main PA speaker Right' },
      { name: 'Yamaha DBR10 700W Stage Monitor', category: 'Speaker', assetTag: 'SPK-003', status: 'available', condition: 'good', notes: 'Floor wedge monitor' },

      { name: 'Chauvet DJ SlimPAR 64 RGBA Light', category: 'Lighting', assetTag: 'LGT-001', status: 'available', condition: 'new', notes: 'Stage wash light' },
      { name: 'Chauvet DJ SlimPAR 64 RGBA Light #2', category: 'Lighting', assetTag: 'LGT-002', status: 'available', condition: 'good', notes: 'Stage wash light' },
      { name: 'Behringer Xenyx Q802USB Compact Mixer', category: 'Other', assetTag: 'OTH-001', status: 'available', condition: 'good', notes: '8-input 2-bus mixer with USB' },
    ];

    const insertedEquipment = await Equipment.insertMany(equipmentItems);
    console.log(`[Seed] Created ${insertedEquipment.length} equipment items.`);

    // Map by assetTag for easy reference
    const eqMap = {};
    insertedEquipment.forEach((item) => {
      eqMap[item.assetTag] = item;
    });

    console.log('[Seed] Seeding 3 realistic sample issues...');

    // Issue 1: Open Active Issue (Freshly issued, not returned yet)
    // Borrowed: MIC-001, CBL-001, STD-001
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 2);

    const issue1 = await Issue.create({
      eventName: 'Annual Tech Symposium 2026',
      borrowerName: 'Sarah Jenkins',
      borrowerContact: 'sarah.j@college.edu',
      issuedBy: 'David Miller (Lab Tech)',
      issueDate: new Date(),
      expectedReturnDate: tomorrow,
      status: 'open',
      items: [
        {
          equipment: eqMap['MIC-001']._id,
          conditionAtIssue: 'good',
          issueNotes: 'Provided with windscreen',
          returned: false,
          conditionAtReturn: null,
          flags: [],
        },
        {
          equipment: eqMap['CBL-001']._id,
          conditionAtIssue: 'good',
          issueNotes: 'Coiled neatly',
          returned: false,
          conditionAtReturn: null,
          flags: [],
        },
        {
          equipment: eqMap['STD-001']._id,
          conditionAtIssue: 'good',
          issueNotes: 'Tightened clutch',
          returned: false,
          conditionAtReturn: null,
          flags: [],
        },
      ],
    });

    // Update their inventory status to 'issued'
    await Equipment.updateMany(
      { _id: { $in: [eqMap['MIC-001']._id, eqMap['CBL-001']._id, eqMap['STD-001']._id] } },
      { status: 'issued' }
    );

    // Issue 2: Partial return with a DAMAGED/DEGRADED item
    // Borrowed: SPK-001 (returned damaged), CBL-005 (returned good), STD-003 (not returned yet, overdue)
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 4);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const issue2 = await Issue.create({
      eventName: 'College Rock Fest Opening Night',
      borrowerName: 'Marcus Vance',
      borrowerContact: '+1-555-019-2834',
      issuedBy: 'Alex Rivera (AV Coordinator)',
      issueDate: threeDaysAgo,
      expectedReturnDate: yesterday, // Overdue
      status: 'partially_returned',
      items: [
        {
          equipment: eqMap['SPK-001']._id,
          conditionAtIssue: 'good',
          issueNotes: 'Tested clean audio before handover',
          returned: true,
          returnedAt: new Date(),
          conditionAtReturn: 'damaged',
          returnNotes: 'Cracked outer enclosure and blown HF driver grill',
          flags: ['damaged'],
        },
        {
          equipment: eqMap['CBL-005']._id,
          conditionAtIssue: 'new',
          issueNotes: 'Brand new cable',
          returned: true,
          returnedAt: new Date(),
          conditionAtReturn: 'good',
          returnNotes: 'Clean, no cuts',
          flags: [],
        },
        {
          equipment: eqMap['STD-003']._id,
          conditionAtIssue: 'good',
          issueNotes: 'Heavy duty pair A',
          returned: false,
          returnedAt: null,
          conditionAtReturn: null,
          returnNotes: 'Still at backstage venue, will return tomorrow',
          flags: ['overdue'],
        },
      ],
    });

    // Update inventory for issue 2
    await Equipment.findByIdAndUpdate(eqMap['SPK-001']._id, { status: 'under_repair', condition: 'damaged' });
    await Equipment.findByIdAndUpdate(eqMap['CBL-005']._id, { status: 'available', condition: 'good' });
    await Equipment.findByIdAndUpdate(eqMap['STD-003']._id, { status: 'issued' });

    // Issue 3: Closed with issues - 1 item returned, 1 item MISSING
    // Borrowed: MIC-004 (Rode Wireless) and CBL-004
    const fiveDaysAgo = new Date();
    fiveDaysAgo.setDate(fiveDaysAgo.getDate() - 5);
    const twoDaysAgo = new Date();
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

    const issue3 = await Issue.create({
      eventName: 'Student Council Debate',
      borrowerName: 'Elena Rostova',
      borrowerContact: 'elena.rostova@campus.org',
      issuedBy: 'David Miller (Lab Tech)',
      issueDate: fiveDaysAgo,
      expectedReturnDate: twoDaysAgo,
      status: 'closed_with_issues',
      items: [
        {
          equipment: eqMap['CBL-004']._id,
          conditionAtIssue: 'good',
          issueNotes: 'Straight jack cable',
          returned: true,
          returnedAt: twoDaysAgo,
          conditionAtReturn: 'good',
          returnNotes: 'Returned in good order',
          flags: [],
        },
        {
          equipment: eqMap['MIC-004']._id,
          conditionAtIssue: 'fair',
          issueNotes: 'Wireless transmitter unit B',
          returned: false,
          returnedAt: null,
          conditionAtReturn: null,
          returnNotes: 'Borrower reported lost during auditorium teardown',
          flags: ['missing'],
        },
      ],
    });

    // Update inventory for issue 3
    await Equipment.findByIdAndUpdate(eqMap['CBL-004']._id, { status: 'available', condition: 'good' });
    await Equipment.findByIdAndUpdate(eqMap['MIC-004']._id, { status: 'missing' });

    console.log('[Seed] Database seeded successfully!');
    console.log('Seed summary:');
    console.log(`- 20 Equipment items`);
    console.log(`- Issue 1 (Active Open): 3 items issued`);
    console.log(`- Issue 2 (Partial/Overdue/Damaged): 1 damaged (under_repair), 1 returned (good), 1 overdue`);
    console.log(`- Issue 3 (Closed With Issues): 1 returned, 1 missing`);

    if (require.main === module && process.env.NODE_ENV !== 'test') {
      await disconnectDB();
      process.exit(0);
    }
  } catch (error) {
    console.error('[Seed Error]', error);
    process.exit(1);
  }
};

if (require.main === module) {
  seedData();
}

module.exports = seedData;
