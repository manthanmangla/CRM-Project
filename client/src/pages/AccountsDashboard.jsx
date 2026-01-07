import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { 
  Eye, 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  User, 
  Calendar,
  FileText,
  Download,
  Image,
  File
} from 'lucide-react';
import axios from 'axios';

const AccountsDashboard = () => {
  const [leads, setLeads] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [selectedLead, setSelectedLead] = useState(null);
  const [showProofModal, setShowProofModal] = useState(false);
  const [fakeReason, setFakeReason] = useState('');
  const [markingFake, setMarkingFake] = useState(false);
  const [currentProofIndex, setCurrentProofIndex] = useState(0);
  const [showVerifiedSection, setShowVerifiedSection] = useState(true);
  const [pendingLeads, setPendingLeads] = useState([]);
  const [verifiedLeads, setVerifiedLeads] = useState([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      console.log('Fetching dashboard data...');
      const [leadsRes, statsRes] = await Promise.all([
        axios.get('/api/accounts/leads'),
        axios.get('/api/accounts/dashboard')
      ]);
      
      console.log('Leads response:', leadsRes.data);
      
      // Use new response structure
      // Filter out fake leads from both lists
      setPendingLeads((leadsRes.data.pendingLeads || []).filter(l => !l.isFake));
      setVerifiedLeads((leadsRes.data.verifiedLeads || []).filter(l => !l.isFake));
      setStats(statsRes.data);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateAccountStatus = async (leadId, accountStatus) => {
    try {
      await axios.put(`/api/accounts/leads/${leadId}/status`, { accountStatus });
      // Refetch dashboard data to update UI
      fetchDashboardData();
      setShowProofModal(false);
    } catch (error) {
      console.error('Error updating account status:', error);
    }
  };

  const markAsFake = async (leadId, reason) => {
    setMarkingFake(true);
    try {
      await axios.put(`/api/accounts/leads/${leadId}/mark-fake`, { reason });
      setShowProofModal(false);
      setSelectedLead(null);
      setFakeReason('');
      // Remove lead from dashboard immediately
      setPendingLeads(leads => leads.filter(l => l.id !== leadId));
      setVerifiedLeads(leads => leads.filter(l => l.id !== leadId));
      fetchDashboardData();
    } catch (error) {
      console.error('Error marking as fake:', error);
    } finally {
      setMarkingFake(false);
    }
  };

  const viewProofs = (lead) => {
    setSelectedLead(lead);
    setCurrentProofIndex(0);
    setShowProofModal(true);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'VERIFIED': return 'badge-success';
      case 'REJECTED': return 'badge-error';
      default: return 'badge-warning';
    }
  };

  const navigateProof = (direction) => {
    if (!selectedLead) return;
    
    if (direction === 'prev') {
      setCurrentProofIndex(prev => 
        prev === 0 ? selectedLead.proofs.length - 1 : prev - 1
      );
    } else {
      setCurrentProofIndex(prev => 
        prev === selectedLead.proofs.length - 1 ? 0 : prev + 1
      );
    }
  };

  const getFileIcon = (fileName) => {
    const ext = fileName.split('.').pop().toLowerCase();
    return ext.match(/(jpg|jpeg|png|gif|webp)$/) ? 
      <Image className="h-4 w-4 text-gray-400" /> : 
      <File className="h-4 w-4 text-gray-400" />;
  };

  if (loading) {
    return (
      <Layout title="Accounts Dashboard">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Accounts Dashboard">
      <div className="space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-2 bg-warning/10 rounded-lg">
                <Eye className="h-6 w-6 text-warning" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Pending Review</p>
                <p className="text-2xl font-bold text-gray-900">{stats.pendingLeads || 0}</p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-2 bg-success/10 rounded-lg">
                <CheckCircle className="h-6 w-6 text-success" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Verified</p>
                <p className="text-2xl font-bold text-gray-900">{stats.verifiedLeads || 0}</p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-2 bg-error/10 rounded-lg">
                <AlertTriangle className="h-6 w-6 text-error" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Marked Fake</p>
                <p className="text-2xl font-bold text-gray-900">{stats.fakeLeads || 0}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Leads for Review */}
        <div className="card">
          <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
            <h3 className="text-lg font-semibold text-gray-900">Leads for Payment Verification</h3>
            <button
              className="btn btn-sm btn-secondary"
              onClick={() => setShowVerifiedSection(v => !v)}
            >
              {showVerifiedSection ? 'Hide Verified' : 'Show Verified'}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Lead Details
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Seller
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Closed Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Proofs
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
                {pendingLeads.map((lead) => (
                  <tr key={lead.id}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{lead.name}</div>
                        <div className="text-sm text-gray-500">{lead.phone}</div>
                        <div className="text-sm text-gray-500">{lead.source}</div>
                        {lead.batch && (
                          <div className="text-xs text-gray-400">Batch: {lead.batch.name}</div>
                        )}
                        <div className="text-xs text-gray-400">Books: {lead.books ? 'Yes' : 'No'}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <User className="h-4 w-4 text-gray-400 mr-2" />
                        <span className="text-sm text-gray-900">{lead.assignedTo?.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <div className="flex items-center">
                        <Calendar className="h-4 w-4 text-gray-400 mr-2" />
                        {new Date(lead.closedAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => viewProofs(lead)}
                          className="btn btn-sm btn-outline"
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          View {lead.proofs.length} Proof{lead.proofs.length !== 1 ? 's' : ''}
                        </button>
                        {lead.hasDiscount && (
                          <span className="badge badge-accent">Discount</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`badge ${getStatusColor(lead.accountStatus)}`}>
                        {lead.accountStatus}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => updateAccountStatus(lead.id, 'VERIFIED')}
                          className="btn btn-sm btn-success"
                          disabled={lead.accountStatus === 'VERIFIED'}
                        >
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Verify
                        </button>
                        <button
                          onClick={() => {
                            setSelectedLead(lead);
                            setShowProofModal(true);
                          }}
                          className="btn btn-sm btn-error"
                          disabled={lead.accountStatus === 'REJECTED'}
                        >
                          <XCircle className="h-3 w-3 mr-1" />
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pendingLeads.length === 0 && (
            <div className="text-center py-8">
              <CheckCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No leads pending verification</p>
            </div>
          )}
        </div>

        {/* Verified Section */}
        {showVerifiedSection && (
          <div className="card mt-6">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-success-700">Verified Leads</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Lead Details
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Seller
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Closed Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Proofs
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
                  {verifiedLeads.map((lead) => (
                    <tr key={lead.id}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">{lead.name}</div>
                          <div className="text-sm text-gray-500">{lead.phone}</div>
                          <div className="text-sm text-gray-500">{lead.source}</div>
                          {lead.batch && (
                            <div className="text-xs text-gray-400">Batch: {lead.batch.name}</div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <User className="h-4 w-4 text-gray-400 mr-2" />
                          <span className="text-sm text-gray-900">{lead.assignedTo?.name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        <div className="flex items-center">
                          <Calendar className="h-4 w-4 text-gray-400 mr-2" />
                          {new Date(lead.closedAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        <div className="flex items-center space-x-2">
                          <FileText className="h-4 w-4 text-gray-400" />
                          <span>{lead.proofs.length} file(s)</span>
                          {lead.hasDiscount && (
                            <span className="badge badge-accent">Discount</span>
                          )}
                          <button
                            onClick={() => viewProofs(lead)}
                            className="text-primary-600 hover:text-primary-900"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`badge ${getStatusColor(lead.accountStatus)}`}>
                          {lead.accountStatus}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex space-x-2">
                          <button
                            onClick={() => updateAccountStatus(lead.id, 'VERIFIED')}
                            className="btn btn-sm btn-success"
                            disabled={lead.accountStatus === 'VERIFIED'}
                          >
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Verify
                          </button>
                          <button
                            onClick={() => {
                              setSelectedLead(lead);
                              setShowProofModal(true);
                            }}
                            className="btn btn-sm btn-error"
                            disabled={lead.accountStatus === 'REJECTED'}
                          >
                            <XCircle className="h-3 w-3 mr-1" />
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {verifiedLeads.length === 0 && (
              <div className="text-center py-8">
                <CheckCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No verified leads found</p>
              </div>
            )}
          </div>
        )}

        {/* Enhanced Proof Review Modal */}
        {showProofModal && selectedLead && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  Review Proofs - {selectedLead.name}
                </h3>
                <button
                  onClick={() => {
                    setShowProofModal(false);
                    setSelectedLead(null);
                    setFakeReason('');
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <XCircle className="h-6 w-6" />
                </button>
              </div>
              
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Lead Information</h4>
                    <div className="space-y-1 text-sm text-gray-600">
                      <p><strong>Name:</strong> {selectedLead.name}</p>
                      <p><strong>Phone:</strong> {selectedLead.phone}</p>
                      <p><strong>Source:</strong> {selectedLead.source}</p>
                      <p><strong>Seller:</strong> {selectedLead.assignedTo?.name}</p>
                      <p><strong>Closed:</strong> {new Date(selectedLead.closedAt).toLocaleString()}</p>
                      {selectedLead.hasDiscount && (
                        <p><strong>Discount:</strong> Yes</p>
                      )}
                      <p>
                        <strong>Seller Comments:</strong>{' '}
                        {selectedLead.comments ? selectedLead.comments : <span className="text-gray-400">No comments</span>}
                      </p>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Payment Details</h4>
                    <div className="space-y-1 text-sm text-gray-600">
                      <p>
                        <strong>Amount:</strong>{' '}
                        {selectedLead.batch ? (
                          selectedLead.books
                            ? `₹${Number(selectedLead.batch.batchPrice) + Number(selectedLead.batch.bookPrice)}`
                            : `₹${Number(selectedLead.batch.batchPrice)}`
                        ) : 'N/A'}
                      </p>
                      <p>
                        <strong>Calculation:</strong>{' '}
                        {selectedLead.batch ? (
                          selectedLead.books
                            ? `Batch Price (₹${selectedLead.batch.batchPrice}) + Book Price (₹${selectedLead.batch.bookPrice})`
                            : `Batch Price Only (₹${selectedLead.batch.batchPrice})`
                        ) : 'N/A'}
                      </p>
                      <p><strong>Payment Method:</strong> {selectedLead.paymentMethod || 'N/A'}</p>
                      <p><strong>Transaction ID:</strong> {selectedLead.transactionId || 'N/A'}</p>
                      <p><strong>Has Discount:</strong> {selectedLead.discount ? 'Yes' : 'No'}</p>
                    </div>
                  </div>
                </div>

                {/* Proof Viewer */}
                <div className="border rounded-lg p-4">
                  <div className="flex justify-between items-center mb-4">
                    <h4 className="font-medium text-gray-900">
                      Proof {currentProofIndex + 1} of {selectedLead.proofs.length}
                    </h4>
                    <div className="flex space-x-2">
                      <button 
                        onClick={() => navigateProof('prev')}
                        className="btn btn-sm btn-outline"
                        disabled={selectedLead.proofs.length <= 1}
                      >
                        Previous
                      </button>
                      <button 
                        onClick={() => navigateProof('next')}
                        className="btn btn-sm btn-outline"
                        disabled={selectedLead.proofs.length <= 1}
                      >
                        Next
                      </button>
                    </div>
                  </div>

                  {selectedLead.proofs.length > 0 ? (
                    <div className="flex flex-col items-center">
                      {(() => {
                        const currentProof = selectedLead.proofs[currentProofIndex];
                        // Use the filePath directly, do not change or extract filename
                        const proofUrl = `/${currentProof.filePath.replace(/\\/g, '/')}`;
                        
                        if (currentProof.fileType && currentProof.fileType.includes('image')) {
                          return (
                            <div className="w-full flex flex-col items-center">
                              <img 
                                src={proofUrl}
                                alt={currentProof.fileName}
                                className="max-h-96 max-w-full rounded border cursor-pointer"
                                onClick={() => window.open(proofUrl, '_blank')}
                              />
                              <p className="mt-2 text-sm text-gray-500">Click to open in new tab</p>
                            </div>
                          );
                        } else if (currentProof.fileType === 'application/pdf') {
                          return (
                            <div className="w-full">
                              <div className="text-center mb-4">
                                <FileText className="h-16 w-16 mx-auto text-gray-400 mb-2" />
                                <p className="text-gray-700 font-medium">{currentProof.fileName}</p>
                                <p className="text-sm text-gray-500">PDF Document</p>
                              </div>
                              <div className="flex justify-center space-x-4">
                                <a
                                  href={proofUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn btn-primary"
                                >
                                  Open PDF in New Tab
                                </a>
                                <a
                                  href={proofUrl}
                                  download={currentProof.fileName}
                                  className="btn btn-outline"
                                >
                                  <Download className="h-4 w-4 mr-2" />
                                  Download PDF
                                </a>
                              </div>
                              <div className="mt-4">
                                <iframe
                                  src={proofUrl}
                                  title={currentProof.fileName}
                                  className="w-full h-96 border rounded"
                                />
                              </div>
                            </div>
                          );
                        } else {
                          return (
                            <div className="p-8 border rounded-lg text-center">
                              <FileText className="h-16 w-16 mx-auto text-gray-400 mb-2" />
                              <p className="text-gray-500">Document proof - Download to view</p>
                              <p className="text-sm text-gray-400 mb-4">{currentProof.fileName}</p>
                              <a
                                href={proofUrl}
                                download={currentProof.fileName}
                                className="btn btn-sm btn-primary"
                              >
                                <Download className="h-4 w-4 mr-2" />
                                Download
                              </a>
                            </div>
                          );
                        }
                      })()}
                      <div className="mt-2 text-sm text-gray-500">
                        File: {selectedLead.proofs[currentProofIndex].fileName}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-500">No proofs uploaded</p>
                    </div>
                  )}
                </div>

                {/* Proof List */}
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">All Proofs</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {selectedLead.proofs.map((proof, index) => {
                      // Use the filePath directly, do not change or extract filename
                      const proofUrl = `/${proof.filePath.replace(/\\/g, '/')}`;
                      return (
                        <div 
                          key={proof.id} 
                          className={`flex items-center justify-between p-2 rounded cursor-pointer ${currentProofIndex === index ? 'bg-primary/10 border border-primary' : 'bg-gray-50'}`}
                          onClick={() => setCurrentProofIndex(index)}
                        >
                          <div className="flex items-center space-x-2">
                            {getFileIcon(proof.fileName)}
                            <span className="text-sm text-gray-700 truncate max-w-xs">
                              {proof.fileName}
                            </span>
                          </div>
                          <a
                            href={proofUrl}
                            download={proof.fileName}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:text-primary/70"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Download className="h-4 w-4" />
                          </a>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Verification Actions */}
                <div className="border-t pt-4">
                  <h4 className="font-medium text-gray-900 mb-2">Verification Actions</h4>
                  <div className="space-y-4">
                    <div className="flex space-x-4">
                      <button
                        onClick={() => updateAccountStatus(selectedLead.id, 'VERIFIED')}
                        className="btn btn-success flex-1"
                        disabled={selectedLead.accountStatus === 'VERIFIED'}
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Approve Payment
                      </button>
                      <button
                        onClick={() => updateAccountStatus(selectedLead.id, 'REJECTED')}
                        className="btn btn-error flex-1"
                        disabled={selectedLead.accountStatus === 'REJECTED'}
                      >
                        <XCircle className="h-4 w-4 mr-2" />
                        Reject Payment
                      </button>
                    </div>
                    
                    <div>
                      <label className="label">Reason for Rejection (optional)</label>
                      <textarea
                        className="textarea w-full"
                        placeholder="Enter reason for rejection..."
                        value={fakeReason}
                        onChange={(e) => setFakeReason(e.target.value)}
                      />
                      <button
                        onClick={() => markAsFake(selectedLead.id, fakeReason)}
                        disabled={!fakeReason.trim() || markingFake}
                        className="btn btn-error btn-sm mt-2"
                      >
                        <AlertTriangle className="h-4 w-4 mr-2" />
                        {markingFake ? 'Marking...' : 'Mark as Fake'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default AccountsDashboard;