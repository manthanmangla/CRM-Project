import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { 
  Clock, 
  CheckCircle, 
  AlertTriangle, 
  User, 
  Calendar,
  Bell,
  TrendingUp
} from 'lucide-react';
import axios from 'axios';

const OpsDashboard = () => {
  const [leads, setLeads] = useState([]);
  const [stats, setStats] = useState({});
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingLeadId, setUpdatingLeadId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [leadsRes, statsRes, notificationsRes] = await Promise.all([
        axios.get('/api/ops/leads'),
        axios.get('/api/ops/dashboard'),
        axios.get('/api/ops/notifications')
      ]);

      setLeads(leadsRes.data);
      setStats(statsRes.data);
      setNotifications(notificationsRes.data);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateOpsStatus = async (leadId, opsStatus) => {
    try {
      await axios.put(`/api/ops/leads/${leadId}/status`, { opsStatus });
      fetchDashboardData();
    } catch (error) {
      console.error('Error updating OPS status:', error);
    }
  };

  const handleToggle = async (leadId, field, value) => {
    setUpdatingLeadId(leadId);
    try {
      await axios.put(`/api/ops/leads/${leadId}/update-status`, { [field]: value });
      fetchDashboardData();
    } catch (error) {
      console.error('Error updating OPS lead status:', error);
    } finally {
      setUpdatingLeadId(null);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'ADDED': return 'badge-success';
      case 'REJECTED': return 'badge-error';
      default: return 'badge-warning';
    }
  };

  const filteredLeads = leads.filter(lead => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      lead.name?.toLowerCase().includes(q) ||
      lead.phone?.toLowerCase().includes(q) ||
      lead.batch?.name?.toLowerCase().includes(q)
    );
  });

  if (loading) {
    return (
      <Layout title="Operations Dashboard">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Operations Dashboard">
      <div className="space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-2 bg-warning-100 rounded-lg">
                <Clock className="h-6 w-6 text-warning-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Pending Review</p>
                <p className="text-2xl font-bold text-gray-900">{stats.pendingLeads || 0}</p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-2 bg-success-100 rounded-lg">
                <CheckCircle className="h-6 w-6 text-success-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Processed</p>
                <p className="text-2xl font-bold text-gray-900">{stats.processedLeads || 0}</p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-2 bg-error-100 rounded-lg">
                <AlertTriangle className="h-6 w-6 text-error-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Fake Leads</p>
                <p className="text-2xl font-bold text-gray-900">{stats.fakeLeads || 0}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Notifications */}
        {notifications.length > 0 && (
          <div className="card p-6">
            <div className="flex items-center mb-4">
              <Bell className="h-5 w-5 text-warning-600 mr-2" />
              <h3 className="text-lg font-semibold text-gray-900">Recent Notifications</h3>
            </div>
            
            <div className="space-y-3">
              {notifications.map((notification) => (
                <div key={notification.id} className="flex items-center p-3 bg-warning-50 rounded-lg">
                  <AlertTriangle className="h-5 w-5 text-warning-600 mr-3" />
                  <div className="flex-1">
                    <p className="text-sm text-gray-900">
                      Lead <strong>{notification.name}</strong> marked as fake by Accounts
                    </p>
                    <p className="text-xs text-gray-500">
                      Seller: {notification.assignedTo?.name} • {new Date(notification.updatedAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Search Box */}
        <div className="card p-4">
          <input
            type="text"
            className="input w-full"
            placeholder="Search by name, phone, or batch..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Leads Table */}
        <div className="card">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">Leads Received for OPS</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Number</th>
                  <th className="px-6 py-3">Batch</th>
                  <th className="px-6 py-3">Books</th>
                  <th className="px-6 py-3">Added to Group</th>
                  <th className="px-6 py-3">Registered on App</th>
                  <th className="px-6 py-3">Amount Paid</th>
                  <th className="px-6 py-3">Proofs</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredLeads.map((lead) => (
                  <tr
                    key={lead.id}
                    className={lead.isFake ? 'bg-red-50' : ''}
                  >
                    <td className="px-6 py-4 font-bold">{lead.name}</td>
                    <td className="px-6 py-4">{lead.phone}</td>
                    <td className="px-6 py-4">{lead.batch?.name || '-'}</td>
                    <td className="px-6 py-4">{lead.books ? 'Yes' : 'No'}</td>
                    <td className="px-6 py-4">
                      <button
                        className={`badge px-4 py-2 rounded-lg text-sm font-semibold ${lead.addedToGroup ? 'bg-success-50 text-success-700' : 'bg-gray-100 text-gray-500'} flex items-center`}
                        onClick={() => handleToggle(lead.id, 'addedToGroup', !lead.addedToGroup)}
                        disabled={updatingLeadId === lead.id}
                      >
                        <CheckCircle className="h-4 w-4 mr-1" />
                        {lead.addedToGroup ? 'Added' : 'Pending'}
                      </button>
                    </td>
                    <td className="px-6 py-4">
                      <button
                        className={`badge px-4 py-2 rounded-lg text-sm font-semibold ${lead.registeredOnApp ? 'bg-success-50 text-success-700' : 'bg-gray-100 text-gray-500'} flex items-center`}
                        onClick={() => handleToggle(lead.id, 'registeredOnApp', !lead.registeredOnApp)}
                        disabled={updatingLeadId === lead.id}
                      >
                        <CheckCircle className="h-4 w-4 mr-1" />
                        {lead.registeredOnApp ? 'Registered' : 'Pending'}
                      </button>
                    </td>
                    <td className="px-6 py-4 font-bold text-success-700">
                      {/* Amount Paid Calculation */}
                      {(() => {
                        if (!lead.batch) return '-';
                        const batchPrice = Number(lead.batch.batchPrice) || 0;
                        const bookPrice = Number(lead.batch.bookPrice) || 0;
                        const amount = lead.books ? batchPrice + bookPrice : batchPrice;
                        return `₹${amount}`;
                      })()}
                    </td>
                    <td className="px-6 py-4">
                      {/* Proofs Display */}
                      <div className="flex flex-wrap gap-2">
                        {lead.proofs && lead.proofs.length > 0 ? (
                          lead.proofs.map(proof => {
                            const proofUrl = `/${proof.filePath.replace(/\\/g, '/')}`;
                            if (proof.fileType && proof.fileType.includes('image')) {
                              return (
                                <img
                                  key={proof.id}
                                  src={proofUrl}
                                  alt={proof.fileName}
                                  className="h-10 w-10 rounded border cursor-pointer"
                                  title={proof.fileName}
                                  onClick={() => window.open(proofUrl, '_blank')}
                                />
                              );
                            } else if (proof.fileType === 'application/pdf') {
                              return (
                                <a
                                  key={proof.id}
                                  href={proofUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-primary-600 underline mr-2"
                                  title={proof.fileName}
                                >
                                  PDF
                                </a>
                              );
                            } else {
                              return (
                                <a
                                  key={proof.id}
                                  href={proofUrl}
                                  download={proof.fileName}
                                  className="text-gray-600 underline mr-2"
                                  title={proof.fileName}
                                >
                                  {proof.fileName}
                                </a>
                              );
                            }
                          })
                        ) : (
                          <span className="text-gray-400 text-xs">No proofs</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default OpsDashboard;