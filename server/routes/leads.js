import express from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import multer from 'multer';
import XLSX from 'xlsx';
import { prisma } from '../server.js';

const router = express.Router();

// Configure multer for CSV/Excel uploads (memory storage for serverless)
const upload = multer({ 
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    const allowedTypes = /csv|xlsx|xls/;
    const extname = allowedTypes.test(file.originalname.toLowerCase());
    
    if (extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only CSV and Excel files are allowed'));
    }
  },
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// In-memory progress tracker (per user)
const uploadProgressMap = {};

// Apply authentication to all routes
router.use(authenticate);
router.use(authorize(['ADMIN']));

// Helper functions
function isValidPhone(phone) {
  // Accept 8-15 digits, allow +, spaces, dashes
  return /^[\d\+\-\s]{8,15}$/.test(phone);
}

async function insertChunkWithRetry(chunk, retries = 3) {
  let attempt = 0;
  while (attempt < retries) {
    try {
      await prisma.lead.createMany({ data: chunk });
      return true;
    } catch (err) {
      attempt++;
      if (attempt >= retries) throw err;
      await new Promise(res => setTimeout(res, 500 * attempt));
    }
  }
}

// Upload leads from CSV/Excel with chunked, validated, fault-tolerant bulk insert
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    const { batchId } = req.body;
    const userId = req.user.id;

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Parse the file
    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet);

    // Initialize progress tracking
    uploadProgressMap[userId] = {
      total: data.length,
      parsed: 0,
      inserted: 0,
      failed: 0,
      duplicates: 0,
      done: false
    };

    // Respond immediately to frontend
    res.json({
      success: true,
      message: 'Upload started',
      total: data.length
    });

    // Process leads asynchronously in background
    processLeadsAsync(data, userId, batchId);

  } catch (error) {
    console.error('Upload leads error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Background processing function
async function processLeadsAsync(data, userId, batchId) {
  try {
    
    // Initialize final results
    const finalResults = {
      totalRecords: data.length,
      validLeads: 0,
      insertedLeads: 0,
      duplicatesSkipped: 0,
      errorRecords: 0,
      failedChunks: 0
    };
    
    // Deduplicate by phone+name+source
    const seen = new Set();
    const validLeads = [];
    const errorLeads = [];
    
    for (const [index, row] of data.entries()) {
      try {
        const name = row.name || row.Name || '';
        let phone = row.phone || row.Phone;
        const source = row.source || row.Source;

        // Ensure phone is a string
        if (phone !== undefined && phone !== null) phone = String(phone);

        let errorReason = '';
        // Only require phone and source, allow empty name
        if (!phone || !source) errorReason = 'Missing phone or source';
        else if (!isValidPhone(phone)) errorReason = 'Invalid phone';

        const key = `${name}-${phone}-${source}`;
        if (seen.has(key)) errorReason = 'Duplicate in file';
        seen.add(key);

        if (errorReason) {
          errorLeads.push({ row: index + 1, name, phone, source, reason: errorReason });
          continue;
        }

        validLeads.push({
          name,
          phone,
          source,
          batchId: batchId || null,
          uploadedById: userId,
          uploadDate: new Date(),
          assignedToId: null // <-- Ensure leads are unassigned by default
        });

        // Update parsed progress
        uploadProgressMap[userId].parsed = index + 1;
        
        // Log progress every 1000 records
        if ((index + 1) % 1000 === 0) {
          console.log(`Parsed ${index + 1}/${data.length} records for user ${userId}`);
        }
      } catch (parseError) {
        console.error(`Error parsing row ${index + 1}:`, parseError);
        errorLeads.push({ row: index + 1, error: parseError.message });
      }
    }

    finalResults.validLeads = validLeads.length;
    finalResults.errorRecords = errorLeads.length;

    console.log(`Parsing complete for user ${userId}. Valid: ${validLeads.length}, Errors: ${errorLeads.length}`);

    // Remove duplicates already in DB (by phone only for performance)
    let leadsToInsert = [];
    if (validLeads.length > 0) {
      try {
        // Ensure all phones are strings
        const phones = validLeads.map(l => String(l.phone));
        console.log(`Checking for existing phones in DB for user ${userId}...`);
        
        const existingPhones = await prisma.lead.findMany({
          where: { phone: { in: phones } },
          select: { phone: true }
        });
        
        const phoneSet = new Set(existingPhones.map(l => l.phone));
        leadsToInsert = validLeads.filter(l => !phoneSet.has(l.phone));
        
        console.log(`Found ${existingPhones.length} existing phones, ${leadsToInsert.length} new leads to insert`);
      } catch (dbError) {
        console.error(`Database check error for user ${userId}:`, dbError);
        // Continue with all leads if DB check fails
        leadsToInsert = validLeads;
      }
    }
    
    const duplicatesSkipped = validLeads.length - leadsToInsert.length;
    finalResults.duplicatesSkipped = duplicatesSkipped;
    uploadProgressMap[userId].duplicates = duplicatesSkipped;

    // Chunked insert with retry and progress updates
    const chunkSize = 50;
    let insertedCount = 0;
    let failedChunks = [];
    const skippedRecords = [];
    
    for (let i = 0; i < leadsToInsert.length; i += chunkSize) {
      const chunk = leadsToInsert.slice(i, i + chunkSize);
      chunk.forEach(lead => { if (lead.phone !== undefined && lead.phone !== null) lead.phone = String(lead.phone); });
      const chunkIndex = Math.floor(i / chunkSize) + 1;
      try {
        // Try bulk insert
        await insertChunkWithRetry(chunk, 3);
        insertedCount += chunk.length;
        uploadProgressMap[userId].inserted = insertedCount;
        await new Promise(resolve => setTimeout(resolve, 200));
      } catch (err) {
        // If bulk insert fails, try inserting each record individually and skip failed ones
        for (const lead of chunk) {
          try {
            if (lead.phone !== undefined && lead.phone !== null) lead.phone = String(lead.phone);
            await prisma.lead.create({ data: lead });
            insertedCount += 1;
            uploadProgressMap[userId].inserted = insertedCount;
          } catch (singleErr) {
            skippedRecords.push({
              name: lead.name,
              phone: lead.phone,
              source: lead.source,
              reason: singleErr.message
            });
            uploadProgressMap[userId].failed += 1;
          }
        }
        failedChunks.push({ start: i, end: i + chunk.length, error: err.message });
      }
    }

    finalResults.insertedLeads = insertedCount;
    finalResults.failedChunks = failedChunks.length;
    finalResults.skippedRecords = skippedRecords;

    console.log(`Insert phase complete for user ${userId}. Inserted: ${insertedCount}, Failed chunks: ${failedChunks.length}`);

    // REMOVE or COMMENT OUT AUTO-ASSIGNMENT BLOCK BELOW
    /*
    if (insertedCount > 0) {
      try {
        console.log(`Starting auto-assignment for user ${userId}...`);
        
        const availableCallers = await prisma.user.findMany({
          where: { 
            department: 'SALES',
            isActive: true,
            isApproved: true
          }
        });

        console.log(`Found ${availableCallers.length} available callers for assignment`);

        if (availableCallers.length > 0) {
          const unassignedLeads = await prisma.lead.findMany({
            where: { 
              assignedToId: null,
              uploadedById: userId
            },
            orderBy: { uploadDate: 'asc' },
            take: insertedCount
          });

          console.log(`Found ${unassignedLeads.length} unassigned leads for user ${userId}`);

          // Round-robin assignment
          for (let i = 0; i < unassignedLeads.length; i++) {
            try {
              const caller = availableCallers[i % availableCallers.length];
              await prisma.lead.update({
                where: { id: unassignedLeads[i].id },
                data: { 
                  assignedToId: caller.id,
                  assignedAt: new Date()
                }
              });
              
              if ((i + 1) % 100 === 0) {
                console.log(`Assigned ${i + 1}/${unassignedLeads.length} leads for user ${userId}`);
              }
            } catch (assignErr) {
              console.error(`Failed to assign lead ${unassignedLeads[i].id}:`, assignErr);
            }
          }
          
          console.log(`Auto-assignment complete for user ${userId}`);
        }
      } catch (assignError) {
        console.error(`Auto-assignment error for user ${userId}:`, assignError);
      }
    }
    */

    // Store final results in progress map for frontend
    uploadProgressMap[userId] = {
      ...uploadProgressMap[userId],
      done: true,
      finalResults,
      summary: `Processed ${finalResults.totalRecords} records: ${finalResults.insertedLeads} inserted, ${finalResults.duplicatesSkipped} duplicates, ${finalResults.errorRecords} errors, ${skippedRecords.length} skipped`
    };

    console.log(`Background processing complete for user ${userId}. Final results:`, finalResults);

    // Log activity
    try {
      await prisma.activity.create({
        data: {
          type: 'LEAD_CREATED',
          description: `Bulk upload complete: ${finalResults.insertedLeads} inserted, ${finalResults.duplicatesSkipped} duplicates, ${finalResults.errorRecords} errors`,
          userId
        }
      });
    } catch (activityError) {
      console.error(`Activity logging error for user ${userId}:`, activityError);
    }

  } catch (error) {
    console.error(`Critical error in background processing for user ${userId}:`, error);
    uploadProgressMap[userId].done = true;
    uploadProgressMap[userId].error = error.message;
  }
}

// Progress endpoint for uploads
router.get('/upload-progress', async (req, res) => {
  const userId = req.user.id;
  const progress = uploadProgressMap[userId] || null;
  res.json(progress);
});

// Get all leads (paginated for admin lead management)
router.get('/', async (req, res) => {
  try {
    // Parse pagination params
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;

    // Optional filters
    const { status, assignedTo } = req.query;
    const where = {};
    if (status) where.status = status;
    if (assignedTo) where.assignedToId = assignedTo;

    // Fetch paginated leads
    const leads = await prisma.lead.findMany({
      where,
      include: {
        assignedTo: { select: { id: true, name: true } },
        uploadedBy: { select: { id: true, name: true } },
        batch: { select: { id: true, name: true } },
        proofs: true
      },
      orderBy: { uploadDate: 'desc' },
      skip: (page - 1) * limit,
      take: limit
    });

    const total = await prisma.lead.count({ where });

    res.json({
      leads,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get leads error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Assign lead to caller
router.put('/:id/assign', async (req, res) => {
  try {
    const { id } = req.params;
    const { assignedToId } = req.body;
    
    const lead = await prisma.lead.update({
      where: { id },
      data: { 
        assignedToId,
        assignedAt: new Date()
      },
      include: {
        assignedTo: {
          select: { id: true, name: true }
        }
      }
    });

    await prisma.activity.create({
      data: {
        type: 'LEAD_ASSIGNED',
        description: `Lead ${lead.name} assigned to ${lead.assignedTo.name}`,
        leadId: id,
        userId: req.user.id
      }
    });

    res.json(lead);
  } catch (error) {
    console.error('Assign lead error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;