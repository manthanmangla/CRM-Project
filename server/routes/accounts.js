import express from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { prisma } from '../server.js';

const router = express.Router();

// Apply authentication to all routes
router.use(authenticate);
router.use(authorize(['ACCOUNTS']));

// Get leads for accounts review (pending and verified)
router.get('/leads', async (req, res) => {
  try {
    console.log('Fetching accounts leads...');
    
    // Fetch both pending and verified leads for accounts dashboard
    const [pendingLeads, verifiedLeads] = await Promise.all([
      prisma.lead.findMany({
        where: { 
          status: 'SUCCESS',
          accountStatus: 'PENDING'
        },
        include: {
          assignedTo: { select: { id: true, name: true } },
          batch: { select: { id: true, name: true, batchPrice: true, bookPrice: true } },
          proofs: {
            orderBy: { uploadedAt: 'desc' }
          }
        },
        orderBy: { closedAt: 'desc' }
      }),
      prisma.lead.findMany({
        where: { 
          status: 'SUCCESS',
          accountStatus: 'VERIFIED'
        },
        include: {
          assignedTo: { select: { id: true, name: true } },
          batch: { select: { id: true, name: true, batchPrice: true, bookPrice: true } },
          proofs: {
            orderBy: { uploadedAt: 'desc' }
          }
        },
        orderBy: { closedAt: 'desc' }
      })
    ]);

    console.log(`Found ${pendingLeads.length} pending leads, ${verifiedLeads.length} verified leads`);
    
    // Return both lists for frontend separation
    res.json({
      pendingLeads,
      verifiedLeads
    });
  } catch (error) {
    console.error('Accounts leads error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update account status
router.put('/leads/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { accountStatus } = req.body;
    
    const lead = await prisma.lead.update({
      where: { id },
      data: { accountStatus },
      include: {
        assignedTo: { select: { id: true, name: true } },
        batch: { select: { id: true, name: true, batchPrice: true, bookPrice: true } }, // Include prices
        proofs: true
      }
    });

    await prisma.activity.create({
      data: {
        type: 'STATUS_CHANGED',
        description: `Account status for lead ${lead.name} changed to ${accountStatus}`,
        leadId: id,
        userId: req.user.id
      }
    });

    res.json(lead);
  } catch (error) {
    console.error('Update account status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mark lead as fake
router.put('/leads/:id/mark-fake', async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    
    const lead = await prisma.lead.update({
      where: { id },
      data: { 
        isFake: true,
        fakeReason: reason,
        accountStatus: 'REJECTED'
      },
      include: {
        assignedTo: { select: { id: true, name: true } },
        batch: { select: { id: true, name: true, batchPrice: true, bookPrice: true } }, // Include prices
        proofs: true
      }
    });

    await prisma.activity.create({
      data: {
        type: 'MARKED_FAKE',
        description: `Lead ${lead.name} marked as fake: ${reason}`,
        leadId: id,
        userId: req.user.id
      }
    });

    res.json(lead);
  } catch (error) {
    console.error('Mark fake error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get dashboard stats
router.get('/dashboard', async (req, res) => {
  try {
    const pendingLeads = await prisma.lead.count({
      where: { 
        status: 'SUCCESS',
        accountStatus: 'PENDING'
      }
    });

    const verifiedLeads = await prisma.lead.count({
      where: { 
        status: 'SUCCESS',
        accountStatus: 'VERIFIED'
      }
    });

    const fakeLeads = await prisma.lead.count({
      where: { isFake: true }
    });

    res.json({
      pendingLeads,
      verifiedLeads,
      fakeLeads
    });
  } catch (error) {
    console.error('Accounts dashboard error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;