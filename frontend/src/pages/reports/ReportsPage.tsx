import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { fetchReports, requestReport } from '../../store/slices/reportsSlice';
import { reportsApi } from '../../services/api';
import toast from 'react-hot-toast';
import { FileText, Download, Plus, Clock, CheckCircle, XCircle, Loader } from 'lucide-react';

export function ReportsPage() {
  const dispatch = useAppDispatch();
  const { jobs, total, loading } = useAppSelector((state) => state.reports);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ reportType: 'daily_attendance', format: 'PDF' as 'PDF' | 'CSV', parameters: { startDate: '', endDate: '' } });

  useEffect(() => { dispatch(fetchReports({})); }, [dispatch]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await dispatch(requestReport(form));
    if (requestReport.fulfilled.match(result)) {
      toast.success('Report requested');
      setShowCreate(false);
    } else toast.error('Failed to request report');
  };

  const handleDownload = async (jobId: string) => {
    try {
      const response = await reportsApi.download(jobId);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `report_${jobId}`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch { toast.error('Download failed'); }
  };

  const statusIcon = (status: string) => {
    switch (status) {
      case 'Completed': return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'Failed': return <XCircle className="w-4 h-4 text-red-500" />;
      case 'Processing': return <Loader className="w-4 h-4 text-blue-500 animate-spin" />;
      default: return <Clock className="w-4 h-4 text-gray-400" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Reports</h1>
        <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg">
          <Plus className="w-4 h-4" /> Generate Report
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Type</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Format</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Requested</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {jobs.map((job: any) => (
              <tr key={job.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium">{job.report_type?.replace(/_/g, ' ')}</td>
                <td className="px-4 py-3">{job.format}</td>
                <td className="px-4 py-3 flex items-center gap-1">{statusIcon(job.status)} {job.status}</td>
                <td className="px-4 py-3 text-gray-500">{new Date(job.created_at).toLocaleString()}</td>
                <td className="px-4 py-3">
                  {job.status === 'Completed' && (
                    <button onClick={() => handleDownload(job.id)} className="text-primary-600 hover:text-primary-700">
                      <Download className="w-4 h-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">Generate Report</h3>
            <form onSubmit={handleCreate} className="space-y-3">
              <select value={form.reportType} onChange={(e) => setForm({ ...form, reportType: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                <option value="daily_attendance">Daily Attendance</option>
                <option value="student_summary">Student Summary</option>
                <option value="school_summary">School Summary</option>
              </select>
              <select value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value as 'PDF' | 'CSV' })} className="w-full px-3 py-2 border rounded-lg">
                <option value="PDF">PDF</option>
                <option value="CSV">CSV</option>
              </select>
              <input type="date" value={form.parameters.startDate} onChange={(e) => setForm({ ...form, parameters: { ...form.parameters, startDate: e.target.value } })} className="w-full px-3 py-2 border rounded-lg" />
              <input type="date" value={form.parameters.endDate} onChange={(e) => setForm({ ...form, parameters: { ...form.parameters, endDate: e.target.value } })} className="w-full px-3 py-2 border rounded-lg" />
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="flex-1 py-2 border rounded-lg">Cancel</button>
                <button type="submit" className="flex-1 py-2 bg-primary-600 text-white rounded-lg">Generate</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
