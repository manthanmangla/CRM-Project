import express from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import XLSX from 'xlsx';
import { prisma } from '../server.js';

const router = express.Router();

// Download caller data (Excel) - make public
router.get('/callers/:id/download', async (req, res) => {
  try {
    const { id } = req.params;

    // Fetch caller info
    const caller = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        department: true,
        isActive: true,
        isApproved: true
      }
    });

    // Fetch assigned leads (include all needed fields)
    const leads = await prisma.lead.findMany({
      where: { assignedToId: id },
      include: {
        batch: { select: { name: true } }
      }
    });

    // Fetch batches assigned to leads
    const batchIds = [...new Set(leads.map(l => l.batch?.name).filter(Boolean))];
    const batches = await prisma.batch.findMany({
      where: { name: { in: batchIds } },
      select: { name: true, batchPrice: true, bookPrice: true, startDate: true, status: true }
    });

    // Stats
    const stats = {
      totalLeads: leads.length,
      successLeads: leads.filter(l => l.status === 'SUCCESS').length,
      fakeLeads: leads.filter(l => l.isFake).length,
      dnpLeads: leads.filter(l => l.status === 'DNP').length,
      activeLeads: leads.filter(l => !['SUCCESS', 'FAKE'].includes(l.status)).length
    };

    // Prepare sheets
    const sheets = {};

    sheets['Caller Info'] = [caller];

    sheets['Leads'] = leads.map(l => ({
      Name: l.name,
      Number: l.phone,
      Source: l.source,
      'Call Status': l.status,
      'PCM Marks': l.twelfthPCMMarks || '',
      'English Marks': l.twelfthEnglishMarks || '',
      '12th Year': l.twelfthYear || '',
      Batch: l.batch?.name || '',
      Books: l.books ? 'Yes' : 'No',
      'Follow Up': l.followUp ? new Date(l.followUp).toLocaleDateString() : '',
      Comments: l.comments || '',
      'Upload Date': l.uploadDate ? new Date(l.uploadDate).toLocaleDateString() : '',
      'Closed At': l.closedAt ? new Date(l.closedAt).toLocaleDateString() : '',
      'Account Status': l.accountStatus,
      'OPS Status': l.opsStatus,
      'Is Fake': l.isFake ? 'Yes' : 'No'
    }));

    sheets['Batches'] = batches;
    sheets['Stats'] = [stats];

    // Create workbook
    const wb = XLSX.utils.book_new();
    Object.entries(sheets).forEach(([sheetName, data]) => {
      const ws = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, sheetName);
    });

    // Send as Excel file
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.attachment(`caller_dashboard_${caller.name.replace(/\s+/g, '_')}.xlsx`);
    res.send(buffer);
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ error: 'Download error' });
  }
});

// Apply authentication to all routes (after download route)
router.use(authenticate);
router.use(authorize(['ADMIN']));

// Dashboard overview
router.get('/dashboard', async (req, res) => {
  try {
    const totalLeads = await prisma.lead.count();
    const activeLeads = await prisma.lead.count({
      where: { status: { notIn: ['SUCCESS', 'FAKE'] } }
    });
    const dnpLeads = await prisma.lead.count({
      where: { status: 'DNP' }
    });
    const convertedLeads = await prisma.lead.count({
      where: { status: 'SUCCESS' }
    });
    const totalCallers = await prisma.user.count({
      where: { department: 'SALES', isActive: true }
    });

    const assignedLeads = await prisma.lead.count({
      where: { assignedToId: { not: null } }
    });

    const conversionRate = assignedLeads > 0 ? (convertedLeads / assignedLeads * 100).toFixed(2) : 0;

    res.json({
      totalLeads,
      activeLeads,
      dnpLeads,
      convertedLeads,
      totalCallers,
      conversionRate
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Dashboard stats endpoint (for cards)
router.get('/stats', async (req, res) => {
  try {
    const totalLeads = await prisma.lead.count();
    const activeLeads = await prisma.lead.count({ where: { status: { notIn: ['SUCCESS', 'FAKE'] } } });
    const dnpLeads = await prisma.lead.count({ where: { status: 'DNP' } });
    const convertedLeads = await prisma.lead.count({ where: { status: 'SUCCESS' } });
    const totalCallers = await prisma.user.count({ where: { department: 'SALES', isActive: true } });
    res.json({ totalLeads, activeLeads, dnpLeads, convertedLeads, totalCallers });
  } catch (error) {
    res.status(500).json({ error: 'Stats error' });
  }
});

// Activity feed endpoint
router.get('/activity-feed', async (req, res) => {
  try {
    const activities = await prisma.activity.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        user: { select: { name: true } },
        lead: { select: { name: true, phone: true } }
      }
    });
    res.json(activities);
  } catch (error) {
    res.status(500).json({ error: 'Activity feed error' });
  }
});

// Global search
router.get('/search', async (req, res) => {
  try {
    let { query, filters, page = 1, limit = 50 } = req.query;
    const pageNum = parseInt(page, 10) || 1;
    const pageLimit = parseInt(limit, 10) || 50;

    // Defensive: trim and validate query
    query = typeof query === 'string' ? query.trim() : '';
    filters = typeof filters === 'string' ? filters.trim() : '';

    let whereClause = {};

    // Only add OR if query is present and not empty
    if (query) {
      // Use indexed fields only for performance
      whereClause.OR = [
        { name: { contains: query, mode: 'insensitive' } },
        { phone: { contains: query, mode: 'insensitive' } },
        { source: { contains: query, mode: 'insensitive' } }
      ];
    }

    // Filters
    if (filters) {
      const filterArray = filters.split(',').map(f => f.trim()).filter(Boolean);
      // Use AND for multiple filters
      let andFilters = [];
      if (filterArray.includes('DNP')) {
        andFilters.push({ status: 'DNP' });
      }
      if (filterArray.includes('CTC')) {
        andFilters.push({ status: 'CTC' });
      }
      if (filterArray.includes('LAST_10_DAYS')) {
        const tenDaysAgo = new Date();
        tenDaysAgo.setDate(tenDaysAgo.getDate() - 10);
        andFilters.push({ uploadDate: { gte: tenDaysAgo } });
      }
      if (filterArray.includes('UNASSIGNED')) {
        andFilters.push({ assignedToId: null });
      }
      if (andFilters.length > 0) {
        whereClause.AND = andFilters;
      }
    }

    // Defensive: If no query and no filters, return empty result
    if (!query && (!filters || filters.length === 0)) {
      return res.json({
        leads: [],
        pagination: {
          page: pageNum,
          limit: pageLimit,
          total: 0,
          pages: 1
        }
      });
    }

    // Paginated leads
    const [leads, total] = await Promise.all([
      prisma.lead.findMany({
        where: whereClause,
        include: {
          assignedTo: { select: { id: true, name: true } },
          uploadedBy: { select: { id: true, name: true } },
          batch: { select: { id: true, name: true } }
        },
        orderBy: { uploadDate: 'desc' },
        skip: (pageNum - 1) * pageLimit,
        take: pageLimit
      }),
      prisma.lead.count({ where: whereClause })
    ]);

    // Always respond with valid structure
    res.json({
      leads,
      pagination: {
        page: pageNum,
        limit: pageLimit,
        total,
        pages: Math.max(1, Math.ceil(total / pageLimit))
      }
    });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Batch management
router.get('/batches', async (req, res) => {
  try {
    const batches = await prisma.batch.findMany({
      include: {
        _count: {
          select: { leads: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(batches);
  } catch (error) {
    console.error('Batches error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/batches', async (req, res) => {
  try {
    const { name, batchPrice, bookPrice, startDate } = req.body;
    
    const batch = await prisma.batch.create({
      data: {
        name,
        batchPrice: parseFloat(batchPrice),
        bookPrice: parseFloat(bookPrice),
        startDate: startDate ? new Date(startDate) : null
      }
    });

    await prisma.activity.create({
      data: {
        type: 'BATCH_CREATED',
        description: `Batch ${name} created`,
        userId: req.user.id
      }
    });

    res.status(201).json(batch);
  } catch (error) {
    console.error('Create batch error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/batches/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, batchPrice, bookPrice, startDate, status } = req.body;
    
    const batch = await prisma.batch.update({
      where: { id },
      data: {
        name,
        batchPrice: parseFloat(batchPrice),
        bookPrice: parseFloat(bookPrice),
        startDate: startDate ? new Date(startDate) : null,
        status
      }
    });

    res.json(batch);
  } catch (error) {
    console.error('Update batch error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Caller management
router.get('/callers', async (req, res) => {
  try {
    const callers = await prisma.user.findMany({
      where: { department: 'SALES' },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        isApproved: true,
        _count: {
          select: {
            assignedLeads: {
              where: { status: { notIn: ['SUCCESS', 'FAKE'] } }
            }
          }
        }
      },
      orderBy: { name: 'asc' }
    });

    res.json(callers);
  } catch (error) {
    console.error('Callers error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/callers/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive, reason } = req.body;
    
    const caller = await prisma.user.update({
      where: { id },
      data: { isActive }
    });

    await prisma.activity.create({
      data: {
        type: 'STATUS_CHANGED',
        description: `Caller ${caller.name} ${isActive ? 'activated' : 'deactivated'}${reason ? `: ${reason}` : ''}`,
        userId: req.user.id
      }
    });

    res.json(caller);
  } catch (error) {
    console.error('Update caller status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Deactivate caller with reason
router.post('/deactivate-caller/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    const caller = await prisma.user.update({
      where: { id },
      data: { isActive: false }
    });
    await prisma.activity.create({
      data: {
        type: 'STATUS_CHANGED',
        description: `Caller ${caller.name} deactivated. Reason: ${reason || 'N/A'}`,
        userId: req.user.id
      }
    });
    res.json(caller);
  } catch (error) {
    res.status(500).json({ error: 'Deactivate caller error' });
  }
});

// Delete caller by ID
router.delete('/callers/:id', async (req, res) => {
  try {
    const { id } = req.params;
    // Optionally: Unassign all leads from this caller before deleting
    await prisma.lead.updateMany({
      where: { assignedToId: id },
      data: { assignedToId: null, assignedAt: null }
    });
    await prisma.user.delete({
      where: { id }
    });
    await prisma.activity.create({
      data: {
        type: 'STATUS_CHANGED',
        description: `Caller deleted`,
        userId: req.user.id
      }
    });
    res.json({ message: 'Caller deleted' });
  } catch (error) {
    console.error('Delete caller error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Lead management
router.get('/leads/:callerId', async (req, res) => {
  try {
    const { callerId } = req.params;
    
    const leads = await prisma.lead.findMany({
      where: { assignedToId: callerId },
      include: {
        batch: {
          select: { id: true, name: true }
        },
        proofs: true
      },
      orderBy: { uploadDate: 'desc' }
    });

    res.json(leads);
  } catch (error) {
    console.error('Caller leads error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/leads/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    const lead = await prisma.lead.update({
      where: { id },
      data: { status },
      include: {
        assignedTo: {
          select: { id: true, name: true }
        }
      }
    });

    await prisma.activity.create({
      data: {
        type: 'STATUS_CHANGED',
        description: `Lead ${lead.name} status changed to ${status}`,
        leadId: lead.id,
        userId: req.user.id
      }
    });

    res.json(lead);
  } catch (error) {
    console.error('Update lead status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Reset leads count for all callers
router.post('/reset-leads-count', async (req, res) => {
  try {
    // Assuming you have a "leadsNeededCount" field in User model
    await prisma.user.updateMany({
      where: { department: 'SALES' },
      data: { leadsNeededCount: 0 }
    });
    await prisma.activity.create({
      data: {
        type: 'STATUS_CHANGED',
        description: 'Lead counts reset by admin',
        userId: req.user.id
      }
    });
    res.json({ message: 'Counts reset successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Reset counts error' });
  }
});

// User approval
router.get('/pending-users', async (req, res) => {
  try {
    const pendingUsers = await prisma.user.findMany({
      where: { isApproved: false },
      select: {
        id: true,
        name: true,
        email: true,
        department: true,
        createdAt: true
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(pendingUsers);
  } catch (error) {
    console.error('Pending users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/users/:id/approve', async (req, res) => {
  try {
    const { id } = req.params;
    const { approved } = req.body;
    
    const user = await prisma.user.update({
      where: { id },
      data: { isApproved: approved },
      select: {
        id: true,
        name: true,
        email: true,
        department: true,
        isApproved: true
      }
    });

    await prisma.activity.create({
      data: {
        type: 'STATUS_CHANGED',
        description: `User ${user.name} ${approved ? 'approved' : 'rejected'}`,
        userId: req.user.id
      }
    });

    res.json(user);
  } catch (error) {
    console.error('Approve user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Batch close endpoint
router.post('/batches/:id/close', async (req, res) => {
  try {
    const { id } = req.params;
    const batch = await prisma.batch.update({
      where: { id },
      data: { status: 'CLOSED' }
    });
    res.json(batch);
  } catch (error) {
    res.status(500).json({ error: 'Batch close error' });
  }
});

// Bulk assign leads to a caller
router.post('/callers/:id/assign-leads', async (req, res) => {
  try {
    const { id } = req.params;
    const { count } = req.body;
    const assignCount = parseInt(count, 10);

    if (!assignCount || assignCount <= 0) {
      return res.status(400).json({ error: 'Invalid count' });
    }

    // Find unassigned leads
    const unassignedLeads = await prisma.lead.findMany({
      where: { assignedToId: null },
      orderBy: { uploadDate: 'asc' },
      take: assignCount
    });

    if (unassignedLeads.length === 0) {
      return res.status(400).json({ error: 'No unassigned leads available' });
    }

    // Assign leads to caller
    const leadIds = unassignedLeads.map(l => l.id);
    await prisma.lead.updateMany({
      where: { id: { in: leadIds } },
      data: { assignedToId: id, assignedAt: new Date() }
    });

    // Update caller's bulk count (optional: store in leadsNeededCount or similar)
    await prisma.user.update({
      where: { id },
      data: { leadsNeededCount: assignCount }
    });

    await prisma.activity.create({
      data: {
        type: 'LEAD_ASSIGNED',
        description: `Bulk assigned ${assignCount} leads to caller`,
        userId: req.user.id
      }
    });

    res.json({ assigned: leadIds.length });
  } catch (error) {
    console.error('Bulk assign error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Reset bulk assignment count for a caller
router.post('/callers/:id/reset-bulk-count', async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.user.update({
      where: { id },
      data: { leadsNeededCount: 0 }
    });
    await prisma.activity.create({
      data: {
        type: 'STATUS_CHANGED',
        description: `Bulk assignment count reset for caller`,
        userId: req.user.id
      }
    });
    res.json({ message: 'Bulk count reset' });
  } catch (error) {
    console.error('Bulk count reset error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;