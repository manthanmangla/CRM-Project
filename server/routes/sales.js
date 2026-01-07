import express from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { prisma } from '../server.js';

const router = express.Router();

// Note: File uploads disabled for serverless deployment
// Use cloud storage (AWS S3, Cloudinary, etc.) for production

// Apply authentication to all routes
router.use(authenticate);
router.use(authorize(['SALES']));

// Get assigned leads for sales user (include batch options for dropdown)
router.get('/leads', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;

    const batches = await prisma.batch.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true, name: true }
    });

    const [leads, total] = await Promise.all([
      prisma.lead.findMany({
        where: { assignedToId: req.user.id },
        include: {
          batch: { select: { id: true, name: true } },
          proofs: true
        },
        orderBy: [
          { assignedAt: 'desc' },
          { uploadDate: 'desc' }
        ],
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.lead.count({
        where: { assignedToId: req.user.id }
      })
    ]);

    // Attach batchOptions to each lead for dropdown
    const leadsWithBatchOptions = leads.map(lead => ({
      ...lead,
      batchOptions: batches
    }));

    res.json({
      leads: leadsWithBatchOptions,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Sales leads error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get daily lead count
router.get('/daily-count', async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const dailyCount = await prisma.lead.count({
      where: {
        assignedToId: req.user.id,
        assignedAt: {
          gte: today
        }
      }
    });

    res.json({ count: dailyCount });
  } catch (error) {
    console.error('Daily count error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update lead status and details
router.put('/leads/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      status,
      comments,
      twelfthPCMMarks,
      twelfthEnglishMarks,
      twelfthYear,
      batchId,
      books,
      discount, // Add discount field
      followUp,
      leadType
    } = req.body;

    // Verify lead belongs to user
    const existingLead = await prisma.lead.findFirst({
      where: { id, assignedToId: req.user.id }
    });

    if (!existingLead) {
      return res.status(404).json({ error: 'Lead not found or not assigned to you' });
    }

    // Parse and validate fields safely
    let booksValue = null;
    if (books !== undefined && books !== null) {
      booksValue = books === true || books === 'true' || books === '1';
    }

    let discountValue = null;
    if (discount !== undefined && discount !== null) {
      discountValue = discount === true || discount === 'true' || discount === '1';
    }

    let followUpValue = null;
    if (followUp && followUp.trim() !== '') {
      const parsedDate = new Date(followUp);
      followUpValue = !isNaN(parsedDate.getTime()) ? parsedDate : null;
    }

    let yearValue = null;
    if (twelfthYear && twelfthYear !== '') {
      yearValue = parseInt(twelfthYear);
      if (isNaN(yearValue)) yearValue = null;
    }

    const updateData = {
      ...(status !== undefined && { status }),
      ...(comments !== undefined && { comments: comments || null }),
      ...(twelfthPCMMarks !== undefined && { twelfthPCMMarks: twelfthPCMMarks || null }),
      ...(twelfthEnglishMarks !== undefined && { twelfthEnglishMarks: twelfthEnglishMarks || null }),
      ...(twelfthYear !== undefined && { twelfthYear: yearValue }),
      ...(books !== undefined && { books: booksValue }),
      ...(discount !== undefined && { discount: discountValue }), // Add discount
      ...(followUp !== undefined && { followUp: followUpValue }),
      ...(leadType !== undefined && { leadType }),
      ...(status === 'SUCCESS' && { closedAt: new Date() })
    };

    // Handle batch relation updates safely
    if (batchId !== undefined) {
      if (batchId && batchId.trim() !== '') {
        updateData.batch = { connect: { id: batchId } };
      } else {
        updateData.batch = { disconnect: true };
      }
    }

    const lead = await prisma.lead.update({
      where: { id },
      data: updateData,
      include: {
        batch: { select: { id: true, name: true, batchPrice: true, bookPrice: true } }, // Include prices
        proofs: true
      }
    });

    await prisma.activity.create({
      data: {
        type: 'STATUS_CHANGED',
        description: `Lead ${lead.name} updated by sales`,
        leadId: lead.id,
        userId: req.user.id
      }
    });

    res.json(lead);
  } catch (error) {
    console.error('Update lead error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Temporarily disable proof upload for serverless
router.post('/leads/:id/proof', async (req, res) => {
  res.status(501).json({ 
    error: 'File upload not available in serverless environment. Use cloud storage.' 
  });
});

// Close lead with success
router.post('/leads/:id/close-success', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Verify lead belongs to user
    const existingLead = await prisma.lead.findFirst({
      where: { id, assignedToId: req.user.id }
    });

    if (!existingLead) {
      return res.status(404).json({ error: 'Lead not found or not assigned to you' });
    }

    const lead = await prisma.lead.update({
      where: { id },
      data: { 
        status: 'SUCCESS',
        closedAt: new Date(),
        accountStatus: 'PENDING',
        opsStatus: 'PENDING'
      },
      include: {
        batch: {
          select: { id: true, name: true }
        },
        proofs: true
      }
    });

    await prisma.activity.create({
      data: {
        type: 'STATUS_CHANGED',
        description: `Lead ${lead.name} closed as success`,
        leadId: id,
        userId: req.user.id
      }
    });

    res.json(lead);
  } catch (error) {
    console.error('Close success error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;