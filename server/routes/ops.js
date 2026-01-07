import express from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { prisma } from '../server.js';

const router = express.Router();

// Apply authentication to all routes
router.use(authenticate);
router.use(authorize(['OPS']));

// Get leads for OPS
router.get('/leads', async (req, res) => {
  try {
    const leads = await prisma.lead.findMany({
      where: { 
        status: 'SUCCESS',
        opsStatus: 'PENDING'
      },
      include: {
        assignedTo: {
          select: { id: true, name: true }
        },
        batch: {
          select: { id: true, name: true, batchPrice: true, bookPrice: true }
        },
        proofs: true
      },
      orderBy: { closedAt: 'desc' }
    });

    res.json(leads);
  } catch (error) {
    console.error('OPS leads error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update OPS status
router.put('/leads/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { opsStatus } = req.body;
    
    const lead = await prisma.lead.update({
      where: { id },
      data: { opsStatus },
      include: {
        assignedTo: {
          select: { id: true, name: true }
        },
        batch: {
          select: { id: true, name: true }
        },
        proofs: true
      }
    });

    await prisma.activity.create({
      data: {
        type: 'STATUS_CHANGED',
        description: `OPS status for lead ${lead.name} changed to ${opsStatus}`,
        leadId: id,
        userId: req.user.id
      }
    });

    res.json(lead);
  } catch (error) {
    console.error('Update OPS status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update OPS lead status (addedToGroup, registeredOnApp)
router.put('/leads/:id/update-status', async (req, res) => {
  try {
    const { id } = req.params;
    const { addedToGroup, registeredOnApp } = req.body;

    const lead = await prisma.lead.update({
      where: { id },
      data: {
        ...(addedToGroup !== undefined && { addedToGroup }),
        ...(registeredOnApp !== undefined && { registeredOnApp })
      }
    });

    await prisma.activity.create({
      data: {
        type: 'STATUS_CHANGED',
        description: `OPS status updated for lead ${lead.name}`,
        leadId: id,
        userId: req.user.id
      }
    });

    res.json(lead);
  } catch (error) {
    console.error('Update OPS lead status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get notifications for fake leads
router.get('/notifications', async (req, res) => {
  try {
    const fakeLeads = await prisma.lead.findMany({
      where: { 
        isFake: true,
        updatedAt: {
          gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // Last 24 hours
        }
      },
      include: {
        assignedTo: {
          select: { id: true, name: true }
        }
      },
      orderBy: { updatedAt: 'desc' }
    });

    res.json(fakeLeads);
  } catch (error) {
    console.error('OPS notifications error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get dashboard stats
router.get('/dashboard', async (req, res) => {
  try {
    const pendingLeads = await prisma.lead.count({
      where: { 
        status: 'SUCCESS',
        opsStatus: 'PENDING'
      }
    });

    const processedLeads = await prisma.lead.count({
      where: { 
        status: 'SUCCESS',
        opsStatus: 'ADDED'
      }
    });

    const fakeLeads = await prisma.lead.count({
      where: { isFake: true }
    });

    res.json({
      pendingLeads,
      processedLeads,
      fakeLeads
    });
  } catch (error) {
    console.error('OPS dashboard error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;