import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { 
  Phone, 
  MessageCircle, 
  Upload, 
  CheckCircle, 
  AlertTriangle,
  FileText,
  Calendar,
  Target,
  PhoneCall // <-- Add PhoneCall icon
} from 'lucide-react';
import axios from 'axios';

const SalesDashboard = () => {
  const [leads, setLeads] = useState([]);
  const [dailyCount, setDailyCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selectedLead, setSelectedLead] = useState(null);
  const [showProofModal, setShowProofModal] = useState(false);
  const [proofFile, setProofFile] = useState(null);
  const [hasDiscount, setHasDiscount] = useState(false);
  const [editingLead, setEditingLead] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [assignedCount, setAssignedCount] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [filteredLeads, setFilteredLeads] = useState([]);

  useEffect(() => {
    fetchLeads(page);
    fetchDailyCount();
  }, [page]);

  useEffect(() => {
    // Filter logic
    let tempLeads = [...leads];
    if (searchTerm.trim()) {
      const term = searchTerm.trim().toLowerCase();
      tempLeads = tempLeads.filter(
        l =>
          l.name?.toLowerCase().includes(term) ||
          l.phone?.toLowerCase().includes(term)
      );
    }
    switch (filterType) {
      case 'UNREACHED':
        tempLeads = tempLeads.filter(
          l => ['FRESH', 'CB', 'DNP'].includes(l.status)
        );
        break;
      case 'CONTACTED':
        tempLeads = tempLeads.filter(l => l.status === 'PICK');
        break;
      case 'HOT':
        tempLeads = tempLeads.filter(l => l.leadType === 'HOT');
        break;
      case 'SUCCESS':
        tempLeads = tempLeads.filter(l => l.status === 'SUCCESS');
        break;
      default:
        // ALL: no filter
        break;
    }
    setFilteredLeads(tempLeads);
  }, [leads, searchTerm, filterType]);

  const fetchLeads = async (pageNum = 1, { silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const response = await axios.get('/api/sales/leads', { params: { page: pageNum, limit: 50 } });
      if (response.data.leads && response.data.pagination) {
        setLeads(response.data.leads);
        setPage(response.data.pagination.page);
        setTotalPages(response.data.pagination.pages);
        setAssignedCount(response.data.pagination.total);
      } else {
        setLeads(response.data);
        setPage(1);
        setTotalPages(1);
        setAssignedCount(response.data.length || 0);
      }
    } catch (error) {
      console.error('Error fetching leads:', error);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const fetchDailyCount = async () => {
    try {
      const response = await axios.get('/api/sales/daily-count');
      setDailyCount(response.data.count);
    } catch (error) {
      console.error('Error fetching daily count:', error);
    }
  };

  const updateLeadStatus = async (leadId, status, comments = '') => {
    try {
      const { data: updated } = await axios.put(`/api/sales/leads/${leadId}`, { status, comments });
      // Optimistically update local state without full reload
      setLeads(prev => prev.map(l => (l.id === leadId ? { ...l, ...updated } : l)));
      // Optionally perform a silent refresh to sync pagination/other changes
      fetchLeads(page, { silent: true });
    } catch (error) {
      console.error('Error updating lead status:', error);
    }
  };

  const uploadProof = async () => {
    if (!proofFile || !selectedLead) return;

    const formData = new FormData();
    formData.append('proof', proofFile);
    formData.append('proofType', 'SCREENSHOT');
    formData.append('hasDiscount', hasDiscount.toString());

    try {
      await axios.post(`/api/sales/leads/${selectedLead.id}/proof`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      setShowProofModal(false);
      setProofFile(null);
      setHasDiscount(false);
      setSelectedLead(null);
      fetchLeads(page, { silent: true });
    } catch (error) {
      console.error('Error uploading proof:', error);
    }
  };

  const closeWithSuccess = async (leadId) => {
    try {
      const { data: updated } = await axios.post(`/api/sales/leads/${leadId}/close-success`);
      setLeads(prev => prev.map(l => (l.id === leadId ? { ...l, ...updated } : l)));
      fetchLeads(page, { silent: true });
    } catch (error) {
      console.error('Error closing lead:', error);
    }
  };

  const handleLeadFieldChange = (leadId, field, value) => {
    setLeads(leads =>
      leads.map(l => l.id === leadId ? { ...l, [field]: value } : l)
    );
  };

  const saveLeadDetails = async (lead) => {
    try {
      const { data: updated } = await axios.put(`/api/sales/leads/${lead.id}`, {
        status: lead.status,
        comments: lead.comments,
        twelfthPCMMarks: lead.twelfthPCMMarks,
        twelfthEnglishMarks: lead.twelfthEnglishMarks,
        twelfthYear: lead.twelfthYear,
        batchId: lead.batchId,
        books: !!lead.books,
        discount: !!lead.discount, // Add discount field
        followUp: lead.followUp ? new Date(lead.followUp).toISOString() : null,
        leadType: lead.leadType
      });
      // Update local state with server response
      setLeads(prev => prev.map(l => (l.id === lead.id ? { ...l, ...updated } : l)));
      setEditingLead(null);
    } catch (error) {
      console.error('Error saving lead details:', error);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'FRESH': return 'badge-primary';
      case 'PICK': return 'badge-secondary';
      case 'DNP': return 'badge-error';
      case 'CTC': return 'badge-error';
      case 'CB': return 'badge-accent';
      case 'NA': return 'badge-warning';
      case 'SUCCESS': return 'badge-success';
      case 'FAKE': return 'badge-error';
      default: return 'badge-primary';
    }
  };

  const renderStatusDropdown = (lead) => {
    const statusOptions = [
      { value: 'FRESH', label: 'Fresh' },
      { value: 'PICK', label: 'Pick' },
      { value: 'DNP', label: 'DNP' },
      { value: 'CTC', label: 'CTC' },
      { value: 'CB', label: 'Callback' },
      { value: 'NA', label: 'Not Available' },
      { value: 'SUCCESS', label: 'Success' }
    ];

    if (lead.isFake) {
      statusOptions.push({ value: 'FAKE', label: 'Fake' });
    }

    return (
      <div className="flex items-center gap-2">
        <div className={`badge ${getStatusColor(lead.status)}`}>
          {lead.status || 'Select'}
        </div>
        <select
          className="select select-bordered select-sm"
          value={lead.status || ''}
          onChange={e => handleLeadFieldChange(lead.id, 'status', e.target.value)}
          onBlur={() => saveLeadDetails({ ...lead, salesStatus: undefined })}
        >
          <option value="">Select Status</option>
          {statusOptions.map(option => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>
    );
  };

  if (loading) {
    return (
      <Layout title="Sales Dashboard">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Sales Dashboard">
      <div className="space-y-6">
        {/* Daily Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-2 bg-primary-100 rounded-lg">
                <Target className="h-6 w-6 text-primary-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Daily Leads</p>
                <p className="text-2xl font-bold text-gray-900">{dailyCount}</p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-2 bg-success-100 rounded-lg">
                <CheckCircle className="h-6 w-6 text-success-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Success Today</p>
                <p className="text-2xl font-bold text-gray-900">
                  {leads.filter(l => l.status === 'SUCCESS' && 
                    new Date(l.closedAt || l.updatedAt).toDateString() === new Date().toDateString()).length}
                </p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-2 bg-warning-100 rounded-lg">
                <Phone className="h-6 w-6 text-warning-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Callbacks</p>
                <p className="text-2xl font-bold text-gray-900">
                  {leads.filter(l => l.status === 'CB').length}
                </p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-2 bg-secondary-100 rounded-lg">
                <Calendar className="h-6 w-6 text-secondary-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Total Assigned</p>
                {/* Fix: Use assignedCount from pagination.total */}
                <p className="text-2xl font-bold text-gray-900">{assignedCount}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Search & Filter Controls */}
        <div className="flex flex-wrap gap-4 items-center mb-4">
          <input
            type="text"
            className="input w-64"
            placeholder="Search by lead name or number..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
          <select
            className="select w-48"
            value={filterType}
            onChange={e => setFilterType(e.target.value)}
          >
            <option value="ALL">All</option>
            <option value="UNREACHED">Unreached (Fresh, CB, DNP)</option>
            <option value="CONTACTED">Contacted (Pick)</option>
            <option value="HOT">Hot</option>
            <option value="SUCCESS">Success</option>
          </select>
        </div>

        {/* Leads Table */}
        <div className="card">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">Your Assigned Leads</h3>
          </div>
          
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Number</th>
                  <th className="px-6 py-3">Source</th>
                  <th className="px-6 py-3">Call Status</th>
                  <th className="px-6 py-3">12th Details</th>
                  <th className="px-6 py-3">Batch</th>
                  <th className="px-6 py-3">Books & Discount</th>
                  <th className="px-6 py-3">Follow Up</th>
                  <th className="px-6 py-3">Comments</th>
                  <th className="px-6 py-3">Lead Type</th>
                  <th className="px-6 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredLeads.map((lead) => (
                  <tr key={lead.id}>
                    <td className="px-6 py-4 font-bold">{lead.name}</td>
                    <td className="px-6 py-4">{lead.phone}</td>
                    <td className="px-6 py-4">{lead.source}</td>
                    <td className="px-6 py-4">
                      {renderStatusDropdown(lead)}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2 items-center">
                        <div className="border rounded px-2 py-1 bg-gray-100 min-w-[60px] text-sm font-semibold">
                          {lead.twelfthPCMMarks || 'PCM'}
                        </div>
                        <select
                          className="select select-bordered select-sm"
                          value={lead.twelfthPCMMarks || ''}
                          onChange={e => handleLeadFieldChange(lead.id, 'twelfthPCMMarks', e.target.value)}
                          onBlur={e => saveLeadDetails({ ...lead, twelfthPCMMarks: e.target.value })}
                        >
                          <option value="">Select %</option>
                          <option value="<60">&lt;60%</option>
                          <option value="60-65">60-65%</option>
                          <option value="65-70">65-70%</option>
                          <option value="70-80">70-80%</option>
                          <option value="80-90">80-90%</option>
                          <option value=">90">&gt;90%</option>
                        </select>
                        <div className="border rounded px-2 py-1 bg-gray-100 min-w-[60px] text-sm font-semibold">
                          {lead.twelfthEnglishMarks || 'English'}
                        </div>
                        <select
                          className="select select-bordered select-sm"
                          value={lead.twelfthEnglishMarks || ''}
                          onChange={e => handleLeadFieldChange(lead.id, 'twelfthEnglishMarks', e.target.value)}
                          onBlur={e => saveLeadDetails({ ...lead, twelfthEnglishMarks: e.target.value })}
                        >
                          <option value="">Select %</option>
                          <option value="<60">&lt;60%</option>
                          <option value="60-65">60-65%</option>
                          <option value="65-70">65-70%</option>
                          <option value="70-80">70-80%</option>
                          <option value="80-90">80-90%</option>
                          <option value=">90">&gt;90%</option>
                        </select>
                        <select
                          className="select select-bordered select-sm"
                          value={lead.twelfthYear || ''}
                          onChange={e => handleLeadFieldChange(lead.id, 'twelfthYear', e.target.value)}
                          onBlur={e => saveLeadDetails({ ...lead, twelfthYear: e.target.value })}
                        >
                          <option value="">Year</option>
                          {Array.from({ length: 7 }, (_, i) => {
                            const year = new Date().getFullYear() - 5 + i;
                            return <option key={year} value={year}>{year}</option>;
                          })}
                        </select>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <div className="border rounded px-2 py-1 bg-gray-100 min-w-[80px] text-sm font-semibold">
                          {lead.batchOptions?.find(b => b.id === lead.batchId)?.name || 'Select'}
                        </div>
                        <select
                          className="select select-bordered select-sm"
                          value={lead.batchId || ''}
                          onChange={e => handleLeadFieldChange(lead.id, 'batchId', e.target.value)}
                          onBlur={() => saveLeadDetails({ ...lead, salesStatus: undefined })}
                        >
                          <option value="">Select</option>
                          {lead.batchOptions?.map(batch => (
                            <option key={batch.id} value={batch.id}>{batch.name}</option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div>
                          <input
                            type="checkbox"
                            className="checkbox checkbox-primary"
                            checked={lead.books || false}
                            onChange={e => handleLeadFieldChange(lead.id, 'books', e.target.checked)}
                            onBlur={() => saveLeadDetails({ ...lead, salesStatus: undefined })}
                          />
                          <span className="ml-2 text-sm">Books</span>
                        </div>
                        <div>
                          <input
                            type="checkbox"
                            className="checkbox checkbox-accent"
                            checked={lead.discount || false}
                            onChange={e => handleLeadFieldChange(lead.id, 'discount', e.target.checked)}
                            onBlur={() => saveLeadDetails({ ...lead, salesStatus: undefined })}
                          />
                          <span className="ml-2 text-sm">Discount</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <input
                        type="date"
                        className="input input-bordered input-sm"
                        value={lead.followUp ? lead.followUp.slice(0,10) : ''}
                        onChange={e => handleLeadFieldChange(lead.id, 'followUp', e.target.value)}
                        onBlur={() => saveLeadDetails({ ...lead, salesStatus: undefined })}
                      />
                    </td>
                    <td className="px-6 py-4">
                      <textarea
                        className="textarea textarea-bordered textarea-sm w-full"
                        value={lead.comments || ''}
                        onChange={e => handleLeadFieldChange(lead.id, 'comments', e.target.value)}
                        onBlur={() => saveLeadDetails({ ...lead, salesStatus: undefined })}
                        placeholder="Comments"
                      />
                    </td>
                    <td className="px-6 py-4">
                      <select
                        className="select select-bordered select-sm"
                        style={{ minWidth: '120px', width: '140px' }} // Increased width for visibility
                        value={lead.leadType || 'COLD'}
                        onChange={e => handleLeadFieldChange(lead.id, 'leadType', e.target.value)}
                        onBlur={() => saveLeadDetails({ ...lead, salesStatus: undefined })}
                      >
                        <option value="COLD">Cold</option>
                        <option value="POTENTIAL">Potential</option>
                        <option value="HOT">Hot</option>
                        <option value="CONFIRMED">Confirmed</option>
                      </select>
                      
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        <button 
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            setSelectedLead(lead);
                            setShowProofModal(true);
                          }}
                        >
                          <Upload className="h-4 w-4" />
                        </button>
                        {/* Call button */}
                        <a
                          href={`tel:${lead.phone}`}
                          className="btn btn-outline btn-sm"
                          title="Call Lead"
                          style={{ padding: '0.5rem' }}
                        >
                          <PhoneCall className="h-4 w-4 text-primary-600" />
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          <div className="flex justify-center items-center mt-4 space-x-2">
            <button
              className="btn btn-sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </button>
            <span className="text-sm">
              Page {page} of {totalPages}
            </span>
            <button
              className="btn btn-sm"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
            <input
              type="number"
              min={1}
              max={totalPages}
              value={page}
              onChange={e => {
                let p = parseInt(e.target.value, 10);
                if (!isNaN(p) && p >= 1 && p <= totalPages) setPage(p);
              }}
              className="input input-sm w-16 text-center"
              style={{ width: '60px' }}
              aria-label="Go to page"
            />
          </div>
        </div>
      </div>

      {/* Proof Upload Modal */}
      {showProofModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Upload Proof</h3>
            
            <div className="space-y-4">
              <div>
                <label className="label">Select File</label>
                <input
                  type="file"
                  accept=".jpeg,.jpg,.png,.pdf"
                  onChange={(e) => setProofFile(e.target.files[0])}
                  className="input input-bordered w-full"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Supported formats: JPEG, PNG, PDF (max 5MB)
                </p>
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="hasDiscount"
                  className="checkbox checkbox-primary"
                  checked={hasDiscount}
                  onChange={(e) => setHasDiscount(e.target.checked)}
                />
                <label htmlFor="hasDiscount" className="text-sm text-gray-700">
                  This lead has a discount
                </label>
              </div>
            </div>

            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => {
                  setShowProofModal(false);
                  setSelectedLead(null);
                  setProofFile(null);
                  setHasDiscount(false);
                }}
                className="btn btn-sm bg-gray-100 text-gray-700 hover:bg-gray-200"
              >
                Cancel
              </button>
              <button
                onClick={uploadProof}
                disabled={!proofFile}
                className="btn btn-sm btn-primary"
              >
                Upload
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default SalesDashboard;