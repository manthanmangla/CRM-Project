import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { 
  Users, 
  UserPlus, 
  Search, 
  Filter, 
  Upload, 
  Download,
  BarChart3,
  TrendingUp,
  UserCheck,
  AlertCircle
} from 'lucide-react';
import axios from 'axios';

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [leads, setLeads] = useState([]);
  const [batches, setBatches] = useState([]);
  const [callers, setCallers] = useState([]);
  const [pendingUsers, setPendingUsers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilters, setSelectedFilters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [activityFeed, setActivityFeed] = useState([]);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadResult, setUploadResult] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dbProgress, setDbProgress] = useState({ parsed: 0, inserted: 0, total: 0, done: false });
  const [leadManagementLeads, setLeadManagementLeads] = useState([]);
  const [leadManagementLoading, setLeadManagementLoading] = useState(false);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchForm, setBatchForm] = useState({ name: '', batchPrice: '', bookPrice: '', startDate: '' });
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const [batchError, setBatchError] = useState('');
  const [showUploadProgress, setShowUploadProgress] = useState(false);
  const [leadManagementPage, setLeadManagementPage] = useState(1);
  const [leadManagementTotalPages, setLeadManagementTotalPages] = useState(1);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchPage, setSearchPage] = useState(1);
  const [searchHasMore, setSearchHasMore] = useState(false);
  const [callerBulkAssign, setCallerBulkAssign] = useState({}); // {callerId: count}

  useEffect(() => {
    fetchDashboardData();
    fetchActivityFeed();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [statsRes, batchesRes, callersRes, pendingUsersRes] = await Promise.all([
        axios.get('/api/admin/dashboard'),
        axios.get('/api/admin/batches'),
        axios.get('/api/admin/callers'),
        axios.get('/api/admin/pending-users')
      ]);

      setStats(statsRes.data);
      setBatches(batchesRes.data);
      setCallers(callersRes.data);
      setPendingUsers(pendingUsersRes.data);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchActivityFeed = async () => {
    try {
      const response = await axios.get('/api/admin/activity-feed');
      setActivityFeed(response.data);
    } catch (error) {
      console.error('Error fetching activity feed:', error);
    }
  };

  const handleSearch = async (page = 1) => {
    // Allow search if query OR filters are present
    if (!searchQuery.trim() && selectedFilters.length === 0) {
      setLeads([]);
      setSearchPage(1);
      setSearchHasMore(false);
      setSearchLoading(false);
      return;
    }
    setSearchLoading(true);
    try {
      const response = await axios.get('/api/admin/search', {
        params: { 
          query: searchQuery,
          filters: selectedFilters.join(','),
          limit: 50,
          page
        }
      });
      // Defensive: handle backend errors
      if (response.data.error) {
        setLeads([]);
        setSearchPage(1);
        setSearchHasMore(false);
        setSearchLoading(false);
        alert(response.data.error);
        return;
      }
      setLeads(response.data.leads || []);
      setSearchPage(response.data.pagination.page);
      setSearchHasMore(response.data.pagination.page < response.data.pagination.pages);
    } catch (error) {
      setLeads([]);
      setSearchPage(1);
      setSearchHasMore(false);
      alert('Search failed. Please try again.');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleFilterToggle = (filter) => {
    setSelectedFilters(prev => 
      prev.includes(filter) 
        ? prev.filter(f => f !== filter)
        : [...prev, filter]
    );
  };

  const approveUser = async (userId, approved) => {
    try {
      await axios.put(`/api/admin/users/${userId}/approve`, { approved });
      fetchDashboardData();
    } catch (error) {
      console.error('Error approving user:', error);
    }
  };

  const toggleCallerStatus = async (callerId, isActive) => {
    try {
      await axios.put(`/api/admin/callers/${callerId}/status`, { isActive });
      fetchDashboardData();
    } catch (error) {
      console.error('Error updating caller status:', error);
    }
  };

  const resetLeadsCount = () => {
    if (window.confirm('Are you sure you want to reset leads count for all callers?')) {
      axios.post('/api/admin/reset-leads-count').then(fetchDashboardData);
    }
  };

  const closeBatch = (batchId) => {
    if (window.confirm('Close this batch?')) {
      axios.post(`/api/admin/batches/${batchId}/close`).then(fetchDashboardData);
    }
  };

  const deactivateCaller = (callerId) => {
    const reason = prompt('Reason for deactivation:');
    if (window.confirm('Deactivate this caller?')) {
      axios.post(`/api/admin/deactivate-caller/${callerId}`, { reason }).then(fetchDashboardData);
    }
  };

  const downloadCallerData = async (callerId) => {
    try {
      const res = await axios.get(`/api/admin/callers/${callerId}/download`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `caller_dashboard_${callerId}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      alert('Download failed. Please check your login and try again.');
    }
  };

  const pollDbProgress = () => {
    axios.get('/api/leads/upload-progress').then(res => {
      if (res.data && res.data.total) {
        setDbProgress(res.data);
        if (!res.data.done) {
          setTimeout(pollDbProgress, 500);
        } else {
          // Show final results for 5 seconds before closing
          setTimeout(() => {
            setShowUploadProgress(false);
            setUploadResult({
              success: true,
              created: res.data.finalResults?.insertedLeads || res.data.inserted,
              duplicates: res.data.finalResults?.duplicatesSkipped || res.data.duplicates,
              errors: res.data.finalResults?.errorRecords || res.data.failed,
              summary: res.data.summary || 'Upload completed'
            });
            fetchDashboardData();
          }, 5000);
        }
      }
    }).catch(err => {
      console.error('Progress polling error:', err);
      setTimeout(pollDbProgress, 1000);
    });
  };

  const handleUploadLeads = async () => {
    if (!uploadFile) return;
    // Validate file type before upload
    const allowedTypes = ['csv', 'xlsx', 'xls'];
    const fileExt = uploadFile.name.split('.').pop().toLowerCase();
    if (!allowedTypes.includes(fileExt)) {
      setUploadResult({ error: 'Only CSV and Excel files are allowed.' });
      return;
    }
    setUploading(true);
    setUploadResult(null);
    setUploadProgress(0);
    setDbProgress({ parsed: 0, inserted: 0, total: 0, done: false });
    
    const formData = new FormData();
    formData.append('file', uploadFile);
    // Optionally add batchId if needed
    try {
      const res = await axios.post('/api/leads/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadProgress(percent);
          }
        }
      });
      
      setUploadProgress(100);
      setShowUploadModal(false); // Close upload modal
      setShowUploadProgress(true); // Show processing modal
      pollDbProgress(); // Start polling immediately
      
    } catch (error) {
      setUploadResult({ error: error.response?.data?.error || 'Upload failed' });
      setUploadProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const fetchLeadManagementLeads = async (page = 1) => {
    setLeadManagementLoading(true);
    try {
      const res = await axios.get('/api/leads', { params: { page, limit: 50 } });
      setLeadManagementLeads(res.data.leads);
      setLeadManagementPage(res.data.pagination.page);
      setLeadManagementTotalPages(res.data.pagination.pages);
    } catch (error) {
      console.error('Error fetching leads:', error);
    } finally {
      setLeadManagementLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'lead-management') {
      fetchLeadManagementLeads(leadManagementPage);
    }
  }, [activeTab, leadManagementPage]);

  const handleBatchFormChange = (e) => {
    setBatchForm({ ...batchForm, [e.target.name]: e.target.value });
  };

  const handleAddBatch = async () => {
    setBatchSubmitting(true);
    setBatchError('');
    try {
      await axios.post('/api/admin/batches', batchForm);
      setShowBatchModal(false);
      setBatchForm({ name: '', batchPrice: '', bookPrice: '', startDate: '' });
      fetchDashboardData();
    } catch (error) {
      setBatchError(error.response?.data?.error || 'Failed to add batch');
    } finally {
      setBatchSubmitting(false);
    }
  };

  const handleLeadStatusChange = async (leadId, status) => {
    try {
      await axios.put(`/api/admin/leads/${leadId}/status`, { status });
      fetchLeadManagementLeads(leadManagementPage);
    } catch (error) {
      console.error('Error updating lead status:', error);
    }
  };

  const handleLeadAssign = async (leadId, assignedToId) => {
    try {
      await axios.put(`/api/leads/${leadId}/assign`, { assignedToId });
      fetchLeadManagementLeads(leadManagementPage);
    } catch (error) {
      console.error('Error assigning lead:', error);
    }
  };

  const handleBulkAssignChange = (callerId, value) => {
    setCallerBulkAssign(prev => ({
      ...prev,
      [callerId]: value
    }));
  };

  const handleBulkAssign = async (callerId) => {
    const count = parseInt(callerBulkAssign[callerId], 10);
    if (!count || count <= 0) return;
    try {
      await axios.post(`/api/admin/callers/${callerId}/assign-leads`, { count });
      fetchDashboardData();
      setCallerBulkAssign(prev => ({ ...prev, [callerId]: '' }));
      alert(`Assigned ${count} leads to caller`);
    } catch (error) {
      alert(error.response?.data?.error || 'Bulk assign failed');
    }
  };

  const handleBulkReset = async (callerId) => {
    try {
      await axios.post(`/api/admin/callers/${callerId}/reset-bulk-count`);
      fetchDashboardData();
      alert('Bulk count reset');
    } catch (error) {
      alert(error.response?.data?.error || 'Reset failed');
    }
  };

  const handleDeleteCaller = async (callerId, callerName) => {
    if (!window.confirm(`Are you sure you want to delete caller "${callerName}"? This action cannot be undone.`)) return;
    try {
      await axios.delete(`/api/admin/callers/${callerId}`);
      fetchDashboardData();
      alert('Caller deleted');
    } catch (error) {
      alert(error.response?.data?.error || 'Delete failed');
    }
  };

  if (loading) {
    return (
      <Layout title="Admin Dashboard">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Admin Dashboard">
      <div className="space-y-6">
        {/* Responsive Navigation Tabs */}
        <div className="border-b border-gray-200">
          <nav className="flex flex-wrap md:flex-nowrap space-x-2 md:space-x-8 overflow-x-auto md:overflow-x-visible scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100">
            {[
              { id: 'overview', label: 'Overview', icon: BarChart3 },
              { id: 'search', label: 'Search & Filter', icon: Search },
              { id: 'batches', label: 'Batch Management', icon: Upload },
              { id: 'lead-management', label: 'Lead Management', icon: Filter },
              { id: 'callers', label: 'Caller Management', icon: Users },
              { id: 'approvals', label: 'User Approvals', icon: UserCheck }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <tab.icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
              <div className="card p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-primary-100 rounded-lg">
                    <Users className="h-6 w-6 text-primary-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">Total Leads</p>
                    <p className="text-2xl font-bold text-gray-900">{stats?.totalLeads || 0}</p>
                  </div>
                </div>
              </div>

              <div className="card p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-success-100 rounded-lg">
                    <TrendingUp className="h-6 w-6 text-success-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">Active Leads</p>
                    <p className="text-2xl font-bold text-gray-900">{stats?.activeLeads || 0}</p>
                  </div>
                </div>
              </div>

              <div className="card p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-warning-100 rounded-lg">
                    <AlertCircle className="h-6 w-6 text-warning-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">DNP Leads</p>
                    <p className="text-2xl font-bold text-gray-900">{stats?.dnpLeads || 0}</p>
                  </div>
                </div>
              </div>

              <div className="card p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-secondary-100 rounded-lg">
                    <BarChart3 className="h-6 w-6 text-secondary-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">Converted</p>
                    <p className="text-2xl font-bold text-gray-900">{stats?.convertedLeads || 0}</p>
                  </div>
                </div>
              </div>

              <div className="card p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-accent-100 rounded-lg">
                    <UserPlus className="h-6 w-6 text-accent-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">Total Callers</p>
                    <p className="text-2xl font-bold text-gray-900">{stats?.totalCallers || 0}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Conversion Rate */}
            <div className="card p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Conversion Rate</h3>
              <div className="flex items-center">
                <div className="flex-1">
                  <div className="flex justify-between text-sm text-gray-500 mb-2">
                    <span>Overall Conversion</span>
                    <span>{stats?.conversionRate || 0}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-primary-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${stats?.conversionRate || 0}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Reset Leads Count Button */}
            <div className="card p-6">
              <button
                className="btn btn-warning btn-md"
                onClick={resetLeadsCount}
              >
                Reset Leads Count
              </button>
            </div>
          </div>
        )}

        {/* Search & Filter Tab */}
        {activeTab === 'search' && (
          <div className="space-y-6">
            <div className="card p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Global Search</h3>
              <div className="flex space-x-4 mb-4">
                <div className="flex-1">
                  <input
                    type="text"
                    placeholder="Search by lead name, phone, or source..."
                    className="input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <button
                  onClick={() => handleSearch(1)}
                  className="btn btn-primary btn-md flex items-center"
                  disabled={searchLoading}
                >
                  {searchLoading ? (
                    <span className="animate-spin h-4 w-4 mr-2 border-b-2 border-white rounded-full"></span>
                  ) : (
                    <Search className="h-4 w-4 mr-2" />
                  )}
                  {searchLoading ? 'Searching...' : 'Search'}
                </button>
              </div>

              <div className="flex flex-wrap gap-2 mb-4">
                {['DNP', 'CTC', 'UNASSIGNED'].map(filter => (
                  <button
                    key={filter}
                    onClick={() => handleFilterToggle(filter)}
                    className={`btn btn-sm ${
                      selectedFilters.includes(filter)
                        ? 'btn-primary'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {filter.replace('_', ' ')}
                  </button>
                ))}
              </div>

              {leads.length > 0 ? (
                <div className="mt-6">
                  <h4 className="text-md font-medium text-gray-900 mb-3">Search Results</h4>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Lead Details
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Status
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Assigned To
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Upload Date
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Source
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {leads.map((lead) => (
                          <tr key={lead.id}>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div>
                                <div className="text-sm font-medium text-gray-900">{lead.name}</div>
                                <div className="text-sm text-gray-500">{lead.phone}</div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`badge ${
                                lead.status === 'SUCCESS' ? 'badge-success' :
                                lead.status === 'FAKE' ? 'badge-error' :
                                'badge-warning'
                              }`}>
                                {lead.status}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {lead.assignedTo?.name || 'Unassigned'}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {new Date(lead.uploadDate).toLocaleDateString('en-GB')}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {lead.source}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {/* Pagination Controls for Search */}
                  <div className="flex justify-center mt-4 space-x-2">
                    <button
                      className="btn btn-sm"
                      disabled={searchPage <= 1}
                      onClick={() => handleSearch(searchPage - 1)}
                    >
                      Previous
                    </button>
                    <span className="text-sm">
                      Page {searchPage}
                    </span>
                    <button
                      className="btn btn-sm"
                      disabled={!searchHasMore}
                      onClick={() => handleSearch(searchPage + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              ) : (
                !searchLoading && (
                  <div className="mt-6 text-center py-8">
                    <Search className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500 text-lg">No results found</p>
                  </div>
                )
              )}
            </div>
          </div>
        )}

        {/* Batches Tab */}
        {activeTab === 'batches' && (
          <div className="space-y-6">
            <div className="card p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Batch Management</h3>
                <div className="flex space-x-2">
                  <button
                    className="btn btn-primary btn-md"
                    onClick={() => setShowBatchModal(true)}
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    Add Batch
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Batch Name
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Pricing
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Start Date
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Leads Count
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {batches.map((batch) => (
                      <tr key={batch.id}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {batch.name}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          <div>Batch: ₹{batch.batchPrice}</div>
                          <div>Book: ₹{batch.bookPrice}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {batch.startDate ? new Date(batch.startDate).toLocaleDateString() : 'Not set'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {batch._count.leads}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`badge ${
                            batch.status === 'ACTIVE' ? 'badge-success' : 'badge-warning'
                          }`}>
                            {batch.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                          <div className="flex space-x-2">
                            <button
                              onClick={() => closeBatch(batch.id)}
                              className="btn btn-sm btn-warning"
                              disabled={batch.status === 'CLOSED'}
                            >
                              Close Batch
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            {/* Add Batch Modal */}
            {showBatchModal && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Add New Batch</h3>
                  <div className="space-y-4">
                    <input
                      type="text"
                      name="name"
                      placeholder="Batch Name"
                      value={batchForm.name}
                      onChange={handleBatchFormChange}
                      className="input"
                    />
                    <input
                      type="number"
                      name="batchPrice"
                      placeholder="Batch Price"
                      value={batchForm.batchPrice}
                      onChange={handleBatchFormChange}
                      className="input"
                    />
                    <input
                      type="number"
                      name="bookPrice"
                      placeholder="Book Price"
                      value={batchForm.bookPrice}
                      onChange={handleBatchFormChange}
                      className="input"
                    />
                    <input
                      type="date"
                      name="startDate"
                      placeholder="Start Date"
                      value={batchForm.startDate}
                      onChange={handleBatchFormChange}
                      className="input"
                    />
                    {batchError && (
                      <div className="text-error-600">{batchError}</div>
                    )}
                  </div>
                  <div className="flex justify-end space-x-3 mt-4">
                    <button
                      onClick={() => {
                        setShowBatchModal(false);
                        setBatchForm({ name: '', batchPrice: '', bookPrice: '', startDate: '' });
                        setBatchError('');
                      }}
                      className="btn btn-sm bg-gray-100 text-gray-700 hover:bg-gray-200"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleAddBatch}
                      disabled={batchSubmitting}
                      className="btn btn-sm btn-primary"
                    >
                      {batchSubmitting ? 'Adding...' : 'Add Batch'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Lead Management Tab */}
        {activeTab === 'lead-management' && (
          <div className="space-y-6">
            <div className="card p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Leads Upload & Management</h3>
                <button
                  className="btn btn-primary btn-md"
                  onClick={() => setShowUploadModal(true)}
                >
                  <Upload className="h-4 w-4 mr-2" />
                  Upload Leads
                </button>
              </div>
              {/* Leads Table */}
              <div className="overflow-x-auto">
                {leadManagementLoading ? (
                  <div className="flex items-center justify-center h-32">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
                  </div>
                ) : (
                  <>
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            Lead Name
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            Phone Number
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            Source
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            Upload Date
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            Status
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            Assigned Caller
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {leadManagementLeads.map((lead) => (
                          <tr key={lead.id}>
                            <td className="px-6 py-4">{lead.name}</td>
                            <td className="px-6 py-4">{lead.phone}</td>
                            <td className="px-6 py-4">{lead.source}</td>
                            <td className="px-6 py-4">{new Date(lead.uploadDate).toLocaleDateString('en-GB')}</td>
                            <td className="px-6 py-4">
                              <select
                                className="select"
                                value={lead.status}
                                onChange={e => handleLeadStatusChange(lead.id, e.target.value)}
                              >
                                <option value="FRESH">Fresh</option>
                                <option value="CONTACTED">Contacted</option>
                                <option value="INTERESTED">Interested</option>
                                <option value="NOT_INTERESTED">Not Interested</option>
                                <option value="CALLBACK">Callback</option>
                                <option value="DNP">DNP</option>
                                <option value="CTC">CTC</option>
                                <option value="SUCCESS">Success</option>
                                <option value="FAKE">Fake</option>
                              </select>
                            </td>
                            <td className="px-6 py-4">
                              <select
                                className="select"
                                value={lead.assignedTo?.id || ''}
                                onChange={e => handleLeadAssign(lead.id, e.target.value)}
                              >
                                <option value="">Unassigned</option>
                                {callers.map(caller => (
                                  <option key={caller.id} value={caller.id}>{caller.name}</option>
                                ))}
                              </select>
                            </td>
                            <td className="px-6 py-4">
                              {/* Optionally add more actions here */}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {/* Pagination Controls */}
                    <div className="flex justify-center items-center mt-4 space-x-2">
                      <button
                        className="btn btn-sm"
                        disabled={leadManagementPage <= 1}
                        onClick={() => setLeadManagementPage(leadManagementPage - 1)}
                      >
                        Previous
                      </button>
                      <span className="text-sm">
                        Page {leadManagementPage} of {leadManagementTotalPages}
                      </span>
                      <button
                        className="btn btn-sm"
                        disabled={leadManagementPage >= leadManagementTotalPages}
                        onClick={() => setLeadManagementPage(leadManagementPage + 1)}
                      >
                        Next
                      </button>
                      {/* Page number input */}
                      <input
                        type="number"
                        min={1}
                        max={leadManagementTotalPages}
                        value={leadManagementPage}
                        onChange={e => {
                          let page = parseInt(e.target.value, 10);
                          if (!isNaN(page) && page >= 1 && page <= leadManagementTotalPages) {
                            setLeadManagementPage(page);
                          }
                        }}
                        className="input input-sm w-16 text-center"
                        style={{ width: '60px' }}
                        aria-label="Go to page"
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Callers Tab */}
        {activeTab === 'callers' && (
          <div className="space-y-6">
            <div className="card p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Caller Management</h3>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Caller Details
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Active Leads
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {callers.map((caller) => (
                      <tr key={caller.id}>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div>
                            <div className="text-sm font-medium text-gray-900">{caller.name}</div>
                            <div className="text-sm text-gray-500">{caller.email}</div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {caller._count.assignedLeads}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`badge ${
                            caller.isActive ? 'badge-success' : 'badge-error'
                          }`}>
                            {caller.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                          <div className="flex flex-col space-y-2">
                            <div className="flex space-x-2">
                              <button
                                onClick={() => toggleCallerStatus(caller.id, !caller.isActive)}
                                className={`btn btn-sm ${
                                  caller.isActive ? 'btn-warning' : 'btn-success'
                                }`}
                              >
                                {caller.isActive ? 'Deactivate' : 'Activate'}
                              </button>
                              <button
                                onClick={() => downloadCallerData(caller.id)}
                                className="btn btn-sm btn-secondary"
                              >
                                Download Data
                              </button>
                              <button
                                className="btn btn-sm btn-error"
                                onClick={() => handleDeleteCaller(caller.id, caller.name)}
                              >
                                Delete
                              </button>
                            </div>
                            <div className="flex space-x-2 mt-2">
                              <input
                                type="number"
                                min={1}
                                placeholder="Leads to Assign"
                                value={callerBulkAssign[caller.id] || ''}
                                onChange={e => handleBulkAssignChange(caller.id, e.target.value)}
                                className="input input-sm w-24"
                              />
                              <button
                                className="btn btn-sm btn-primary"
                                onClick={() => handleBulkAssign(caller.id)}
                                disabled={!callerBulkAssign[caller.id] || parseInt(callerBulkAssign[caller.id], 10) <= 0}
                              >
                                Assign Leads
                              </button>
                              <button
                                className="btn btn-sm btn-warning"
                                onClick={() => handleBulkReset(caller.id)}
                              >
                                Reset Bulk Count
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* User Approvals Tab */}
        {activeTab === 'approvals' && (
          <div className="space-y-6">
            <div className="card p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Pending User Approvals</h3>

              {pendingUsers.length === 0 ? (
                <div className="text-center py-8">
                  <UserCheck className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">No pending approvals</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          User Details
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Department
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Registration Date
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {pendingUsers.map((user) => (
                        <tr key={user.id}>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div>
                              <div className="text-sm font-medium text-gray-900">{user.name}</div>
                              <div className="text-sm text-gray-500">{user.email}</div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="badge badge-primary">
                              {user.department}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {new Date(user.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                            <div className="flex space-x-2">
                              <button
                                onClick={() => approveUser(user.id, true)}
                                className="btn btn-success btn-sm"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => approveUser(user.id, false)}
                                className="btn btn-error btn-sm"
                              >
                                Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Upload Leads Modal */}
        {showUploadModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Upload Leads (CSV/Excel)</h3>
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={e => setUploadFile(e.target.files[0])}
                className="input mb-4"
                disabled={uploading || showUploadProgress}
              />
              <div className="flex justify-end space-x-3 mt-4">
                <button
                  onClick={() => {
                    setShowUploadModal(false);
                    setUploadFile(null);
                    setUploadResult(null);
                    setUploadProgress(0);
                    setShowUploadProgress(false);
                  }}
                  className="btn btn-sm bg-gray-100 text-gray-700 hover:bg-gray-200"
                  disabled={uploading || showUploadProgress}
                >
                  Cancel
                </button>
                <button
                  onClick={handleUploadLeads}
                  disabled={!uploadFile || uploading || showUploadProgress}
                  className="btn btn-sm btn-primary"
                >
                  {uploading ? 'Uploading...' : 'Upload'}
                </button>
              </div>
              {uploadResult && (
                <div className="mt-4">
                  {uploadResult.error ? (
                    <div className="text-error-600">{uploadResult.error}</div>
                  ) : (
                    <div>
                      <div className="text-success-600">Upload successful!</div>
                      <div>Created: {uploadResult.created}</div>
                      <div>Duplicates: {uploadResult.duplicates}</div>
                      <div>Errors: {uploadResult.errors}</div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
        {/* Persistent progress modal - ALWAYS visible during processing */}
        {showUploadProgress && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-lg w-full mx-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                {dbProgress.done ? 'Processing Complete!' : `Processing ${dbProgress.total} Records...`}
              </h3>
              
              {!dbProgress.done && (
                <div className="space-y-4">
                  {/* Parsing Progress */}
                  <div>
                    <div className="flex justify-between text-sm text-gray-600 mb-1">
                      <span>Parsing Records</span>
                      <span>{dbProgress.parsed}/{dbProgress.total}</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${dbProgress.total > 0 ? (dbProgress.parsed/dbProgress.total)*100 : 0}%` }}
                      ></div>
                    </div>
                  </div>
                  
                  {/* Database Insert Progress */}
                  <div>
                    <div className="flex justify-between text-sm text-gray-600 mb-1">
                      <span>Inserting Valid Records</span>
                      <span>{dbProgress.inserted}</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-success-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${dbProgress.total > 0 ? (dbProgress.inserted/dbProgress.total)*100 : 0}%` }}
                      ></div>
                    </div>
                  </div>
                  
                  {/* Status */}
                  <div className="text-center">
                    <div className="text-sm text-gray-500">
                      Inserted: {dbProgress.inserted} | Duplicates: {dbProgress.duplicates} | Failed: {dbProgress.failed}
                    </div>
                    <div className="text-xs text-gray-400 mt-2">
                      Please don't close this window. Processing in background...
                    </div>
                  </div>
                </div>
              )}

              {dbProgress.done && (
                <div className="space-y-4">
                  <div className="text-center p-4 bg-green-50 rounded-lg">
                    <div className="text-lg font-semibold text-green-800 mb-2">Upload Summary</div>
                    <div className="text-sm text-green-700">
                      {dbProgress.summary || 'Processing completed successfully!'}
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="text-center p-3 bg-blue-50 rounded">
                      <div className="font-bold text-blue-800">{dbProgress.finalResults?.totalRecords || dbProgress.total}</div>
                      <div className="text-blue-600">Total Records</div>
                    </div>
                    <div className="text-center p-3 bg-green-50 rounded">
                      <div className="font-bold text-green-800">{dbProgress.finalResults?.insertedLeads || dbProgress.inserted}</div>
                      <div className="text-green-600">Successfully Inserted</div>
                    </div>
                    <div className="text-center p-3 bg-yellow-50 rounded">
                      <div className="font-bold text-yellow-800">{dbProgress.finalResults?.duplicatesSkipped || dbProgress.duplicates}</div>
                      <div className="text-yellow-600">Duplicates Skipped</div>
                    </div>
                    <div className="text-center p-3 bg-red-50 rounded">
                      <div className="font-bold text-red-800">{dbProgress.finalResults?.errorRecords || dbProgress.failed}</div>
                      <div className="text-red-600">Invalid Records</div>
                    </div>
                  </div>
                  
                  <div className="text-center text-xs text-gray-500">
                    This window will close automatically in 5 seconds...
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default AdminDashboard;